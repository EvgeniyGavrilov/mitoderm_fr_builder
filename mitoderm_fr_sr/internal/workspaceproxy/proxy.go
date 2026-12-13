// Package workspaceproxy protects the complete remote development workspace,
// including Vite source files, WebSockets and the existing JWT editor API.
package workspaceproxy

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
)

const cookieName = "__Host-mitoderm-workspace"

type Config struct{ Upstream, PublicOrigin, AccessHash, OriginHash string }

func matches(value, hash string) bool {
	digest := sha256.Sum256([]byte(value))
	return subtle.ConstantTimeCompare([]byte(hex.EncodeToString(digest[:])), []byte(hash)) == 1
}

func New(config Config) (http.Handler, error) {
	target, err := url.Parse(config.Upstream)
	if err != nil || target.Scheme != "http" || (target.Hostname() != "127.0.0.1" && target.Hostname() != "localhost") {
		return nil, fmt.Errorf("loopback upstream required")
	}
	origin, err := url.Parse(config.PublicOrigin)
	if err != nil || origin.Scheme != "https" || origin.Host == "" || origin.Path != "" {
		return nil, fmt.Errorf("HTTPS public origin required")
	}
	for _, hash := range []string{config.AccessHash, config.OriginHash} {
		if decoded, err := hex.DecodeString(hash); err != nil || len(decoded) != 32 {
			return nil, fmt.Errorf("SHA-256 credential hashes required")
		}
	}
	proxy := httputil.NewSingleHostReverseProxy(target)
	base := proxy.Director
	proxy.Director = func(r *http.Request) {
		base(r)
		r.Host = target.Host
		if r.Header.Get("Origin") != "" {
			r.Header.Set("Origin", target.Scheme+"://"+target.Host)
		}
		r.Header.Del("X-Workspace-Origin")
		cookies := r.Cookies()
		r.Header.Del("Cookie")
		for _, cookie := range cookies {
			if cookie.Name != cookieName {
				r.AddCookie(cookie)
			}
		}
	}
	proxy.FlushInterval = -1
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if !matches(r.Header.Get("X-Workspace-Origin"), config.OriginHash) {
			http.Error(w, "Forbidden", 403)
			return
		}
		if requestOrigin := r.Header.Get("Origin"); (requestOrigin != "" && requestOrigin != config.PublicOrigin) || r.Header.Get("Sec-Fetch-Site") == "cross-site" && r.Method != "GET" {
			http.Error(w, "Origin denied", 403)
			return
		}
		if r.URL.Path == "/__workspace/login" && r.Method == "POST" {
			var body struct {
				Token string `json:"token"`
			}
			if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&body) != nil || !matches(body.Token, config.AccessHash) {
				http.Error(w, "Access denied", 401)
				return
			}
			http.SetCookie(w, &http.Cookie{Name: cookieName, Value: body.Token, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: 43200})
			w.WriteHeader(204)
			return
		}
		cookie, err := r.Cookie(cookieName)
		if err != nil || !matches(cookie.Value, config.AccessHash) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'")
			w.WriteHeader(401)
			fmt.Fprint(w, loginPage)
			return
		}
		if r.URL.Path == "/__workspace/health" {
			w.Header().Set("Content-Type", "application/json")
			fmt.Fprint(w, `{"status":"ok"}`)
			return
		}
		// Only the authenticated edge converts the verified public origin to a
		// loopback request. The Gateway's original local-origin and JWT checks remain.
		if strings.HasPrefix(r.URL.Path, "/__workspace/") {
			http.NotFound(w, r)
			return
		}
		proxy.ServeHTTP(w, r)
	}), nil
}

const loginPage = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Рабочая среда Mitoderm</title><style>body{font:16px system-ui;background:#111;color:#eee;max-width:420px;margin:15vh auto;padding:24px}input,button{font:inherit;padding:12px;width:100%;box-sizing:border-box;margin:8px 0}p{line-height:1.5}</style><h1>Рабочая среда Mitoderm</h1><p>Откройте полную ссылку доступа или введите ключ рабочей среды.</p><form><input type="password" name="token" aria-label="Ключ доступа" autocomplete="off" required><button>Открыть рабочую среду</button><p role="status"></p></form><script>
const form=document.querySelector('form'),status=document.querySelector('[role=status]');
async function login(token){status.textContent='Проверка доступа…';try{const r=await fetch('/__workspace/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});if(!r.ok)throw Error('Не удалось подтвердить доступ.');location.reload()}catch(e){status.textContent=e.message}}
form.onsubmit=e=>{e.preventDefault();login(form.elements.token.value)};
const params=new URLSearchParams(location.hash.slice(1)),token=params.get('access');if(token){history.replaceState(null,'',location.pathname+location.search);login(token)}
</script></html>`
