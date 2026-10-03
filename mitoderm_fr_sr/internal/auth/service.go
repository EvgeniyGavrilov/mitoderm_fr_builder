package auth

import (
	"crypto/rand"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// Service хранит зависимости авторизации; секрет не передаётся frontend.
type Service struct {
	users UserStore
	key   []byte
}

// New создаёт ключ подписи автоматически, независимо от пароля пользователя.
// Ключ живёт в памяти: после перезапуска сервера потребуется повторный вход.
func New(users UserStore) (*Service, error) {
	jwtSecret := "mitoderm-secret-key-32bytes-long!" // 32 байта для HS256
	// 32 случайных байта известны только серверу и не отправляются клиенту.
	key := make([]byte, 32)
	copy(key, []byte(jwtSecret))
	if _, err := rand.Read(key); err != nil {
		return nil, fmt.Errorf("generate JWT signing key: %w", err)
	}
	return &Service{users: users, key: key}, nil
}

// issue выдаёт токен на один час. Права берутся из БД, а не из браузера.
func (s *Service) issue(login string) (string, error) {
	now := time.Now()
	// Стандартные claims связывают токен с нашим сервисом и пользователем.
	claims := jwt.RegisteredClaims{
		Subject:   login,
		Issuer:    "mitoderm",
		Audience:  jwt.ClaimStrings{"editor"},
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(time.Hour)),
	}
	// HS256 подписывает данные секретом сервера; токен не шифрует их.
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.key)
}

// user проверяет подпись, срок, назначение токена и существование пользователя.
func (s *Service) user(raw string) (User, error) {
	claims := &jwt.RegisteredClaims{}
	// Принимаем только HS256, обязательный exp и наши issuer/audience.
	_, err := jwt.ParseWithClaims(raw, claims, func(token *jwt.Token) (any, error) {
		return s.key, nil
	}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired(),
		jwt.WithIssuer("mitoderm"), jwt.WithAudience("editor"))
	if err != nil {
		return User{}, err
	}
	// Повторное чтение позволяет отозвать права в будущей БД без перевыпуска JWT.
	user, ok := s.users.Find(claims.Subject)
	if !ok {
		return User{}, fmt.Errorf("user not found")
	}
	return user, nil
}
