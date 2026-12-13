package images

import (
	"errors"
	"os"
	"regexp"
	"strings"
)

var deletingFile = regexp.MustCompile(`^image_[a-f0-9]{32}\.(png|jpg|webp)$`)

// Смена имени — журнал удаления без копирования данных. Пока каталог содержит запись,
// незавершённая операция откатывается; после фиксации каталога удаление завершается.
func (s *Store) recoverDeletes(root *os.Root, records []Record) error {
	active := map[string]bool{}
	for _, record := range records {
		active[record.File] = true
	}
	dir, err := root.Open(".")
	if err != nil {
		return err
	}
	defer dir.Close()
	entries, err := dir.ReadDir(-1)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if !strings.HasPrefix(entry.Name(), ".deleting-") {
			continue
		}
		original := strings.TrimPrefix(entry.Name(), ".deleting-")
		if !deletingFile.MatchString(original) {
			continue
		}
		info, err := root.Lstat(entry.Name())
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return errors.New("invalid image delete journal")
		}
		if active[original] {
			if _, err = root.Lstat(original); !errors.Is(err, os.ErrNotExist) {
				return errors.New("image delete recovery conflict")
			}
			if err = root.Rename(entry.Name(), original); err != nil {
				return err
			}
		} else if err = root.Remove(entry.Name()); err != nil {
			return err
		}
	}
	return nil
}

// Delete сериализует файл, запись и функцию одной блокировкой. Ошибка unlink
// восстанавливает исходное имя и каталог: UI не должен убирать chip при ошибке API.
func (s *Store) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(s.home)
	if err != nil {
		return err
	}
	defer root.Close()
	records, err := s.load(root)
	if err != nil {
		return err
	}
	for i, record := range records {
		if record.ID != id {
			continue
		}
		info, err := root.Lstat(record.File)
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return errors.New("invalid image file")
		}
		journal := ".deleting-" + record.File
		if err = root.Rename(record.File, journal); err != nil {
			return err
		}
		next := append([]Record{}, records[:i]...)
		next = append(next, records[i+1:]...)
		if err = s.save(root, next); err != nil {
			return errors.Join(err, root.Rename(journal, record.File))
		}
		if err = s.removeFile(root, journal); err != nil {
			// Читатели не видят промежуточного состояния: всё ещё держим Store.mu.
			renameErr := root.Rename(journal, record.File)
			saveErr := s.save(root, records)
			return errors.Join(err, renameErr, saveErr)
		}
		return nil
	}
	return errors.New("image not found")
}
