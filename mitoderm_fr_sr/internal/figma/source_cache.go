package figma

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"mitoderm.local/service/internal/contextusage"
	"os"
)

func sourceCacheName(record SourceRecord) string {
	if snapshot, err := hex.DecodeString(record.Snapshot); err == nil && len(snapshot) == 32 {
		return ".figma-context-" + record.Snapshot + ".json"
	}
	data, _ := json.Marshal(struct {
		ID, URL, Email, Connection string
		Options                    Options
	}{record.ID, record.URL, record.Email, record.ConnectionID, record.Options})
	hash := sha256.Sum256(data)
	return ".figma-context-" + hex.EncodeToString(hash[:]) + ".json"
}

// Called with Sources.mu held; caches the actual data and its matching estimate.
// Saving a source now fetches selected data once. Subsequent turns reuse that snapshot.
func (s *Sources) cacheSource(ctx context.Context, root *os.Root, record *SourceRecord, refresh ...bool) (string, error) {
	path := sourceCacheName(*record)
	if len(refresh) == 0 || !refresh[0] {
		if info, err := root.Lstat(path); err == nil {
			if !info.Mode().IsRegular() || info.Size() > 16<<20 {
				return "", errors.New("invalid Figma cache")
			}
			data, err := root.ReadFile(path)
			if err != nil {
				return "", err
			}
			if record.TokenEstimate == nil || record.TokenEstimate.Method != contextusage.Method {
				record.TokenEstimate = contextusage.Figma(string(data))
			}
			return string(data), nil
		} else if !errors.Is(err, os.ErrNotExist) {
			return "", err
		}
	}
	reader, ok := s.provider.(Reader)
	if !ok {
		return "", errors.New("provider cannot read source data")
	}
	target, err := ParseTarget(record.URL)
	if err != nil {
		return "", err
	}
	data, err := reader.Read(ctx, target, record.Options)
	if err != nil {
		return "", err
	}
	if len(data) > 16<<20 {
		return "", errors.New("Figma context exceeds size limit")
	}
	digest := sha256.Sum256([]byte(record.ID + "\n" + data))
	snapshot := hex.EncodeToString(digest[:])
	path = ".figma-context-" + snapshot + ".json"
	var uid [16]byte
	if _, err = rand.Read(uid[:]); err != nil {
		return "", err
	}
	tmp := path + "-" + hex.EncodeToString(uid[:]) + ".tmp"
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return "", err
	}
	defer root.Remove(tmp)
	_, writeErr := f.WriteString(data)
	if err = errors.Join(writeErr, f.Sync(), f.Close()); err != nil {
		return "", err
	}
	if err = root.Rename(tmp, path); err != nil {
		return "", err
	}
	record.TokenEstimate = contextusage.Figma(data)
	record.Snapshot = snapshot
	return data, nil
}

func (s *Sources) resolveCached(ctx context.Context, record SourceRecord) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return "", err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return "", err
	}
	for i, current := range records {
		if current.ID != record.ID {
			continue
		}
		if sourceCacheName(current) != sourceCacheName(record) {
			return "", errors.New("source changed; retry")
		}
		data, err := s.cacheSource(ctx, root, &current)
		if err != nil {
			return "", err
		}
		if records[i].Snapshot != current.Snapshot || records[i].TokenEstimate == nil || records[i].TokenEstimate.Method != contextusage.Method {
			records[i] = current
			if err = s.writeRecords(root, records); err != nil {
				return "", err
			}
		}
		return data, nil
	}
	return "", errors.New("source not found")
}
