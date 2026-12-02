package componentareas

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path"
	"strings"
	"sync"
)

var documentsMu sync.Mutex

// LockDocuments serializes the legacy/new endpoints with version copy, rename and deletion
// in this Gateway process. Callers must release it and must not call handlers while holding it.
func LockDocuments() func() { documentsMu.Lock(); return documentsMu.Unlock }

func checkPath(root *os.Root, name string, missingLeaf bool) error {
	parts := strings.Split(name, "/")
	for i := range parts {
		info, err := root.Lstat(strings.Join(parts[:i+1], "/"))
		if missingLeaf && i == len(parts)-1 && os.IsNotExist(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 || (i < len(parts)-1 && !info.IsDir()) {
			return errors.New("unsafe component path")
		}
		if i == len(parts)-1 && !info.Mode().IsRegular() {
			return errors.New("expected regular file")
		}
	}
	return nil
}

func readBounded(root *os.Root, name string, maximum int64) ([]byte, error) {
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maximum+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maximum {
		return nil, errors.New("file exceeds limit")
	}
	return data, nil
}

func revision(id, version string, data []byte) string {
	var value any
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.UseNumber()
	_ = decoder.Decode(&value)
	canonical, _ := json.Marshal(value)
	sum := sha256.Sum256(append([]byte(id+"\x00"+version+"\x00"), canonical...))
	return hex.EncodeToString(sum[:])
}

func writeDocument(root *os.Root, dir, filename string, output []byte) error {
	name := path.Join(dir, ".areas-"+rand.Text()+".tmp")
	file, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	defer root.Remove(name)
	_, writeErr := file.Write(output)
	syncErr := file.Sync()
	closeErr := file.Close()
	if err := errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	return root.Rename(name, path.Join(dir, filename))
}
