// Package auth проверяет логин, выдаёт JWT и защищает API редактирования.
package auth

import (
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

// User — запись временной базы. Пароль хранится только как bcrypt-хеш.
type User struct {
	Login string
	// Email пользователя редактора, не аккаунта OpenAI.
	Email        string
	PasswordHash []byte
	CanEdit      bool
}

// UserStore отделяет авторизацию от базы: позже здесь будет реализация SQL.
type UserStore interface {
	Find(login string) (User, bool)
}

// MemoryUsers — локальная имитация БД. После создания записи только читаются.
type MemoryUsers struct {
	users map[string]User
}

// NewLocalUsers заполняет имитацию БД тестовым пользователем.
// Это данные для локальной разработки, а не учётная запись production.
func NewLocalUsers() (*MemoryUsers, error) {
	users, err := NewMemoryUsers("editor", "editor-local-123")
	if err != nil {
		return nil, err
	}
	user := users.users["editor"]
	user.Email = "editor@example.com"
	users.users["editor"] = user
	return users, nil
}

// NewMemoryUsers создаёт запись пользователя; login и password здесь — данные БД.
func NewMemoryUsers(login, password string) (*MemoryUsers, error) {
	// Пустые значения и слишком длинный для bcrypt пароль считаем ошибкой настройки.
	if login == "" || len(password) < 12 || len(password) > 72 {
		return nil, fmt.Errorf("user login is required; password must contain 12–72 bytes")
	}
	// Соль генерирует bcrypt; исходный пароль не сохраняется в записи пользователя.
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	// Эта карта заменяет настоящую БД на первом этапе.
	return &MemoryUsers{users: map[string]User{login: {Login: login, PasswordHash: hash, CanEdit: true}}}, nil
}

// Find возвращает запись по логину, а bool показывает, найден ли пользователь.
func (s *MemoryUsers) Find(login string) (User, bool) {
	user, ok := s.users[login]
	return user, ok
}
