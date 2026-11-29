//go:build darwin || linux

package figmatransfer

import (
	"os/exec"
	"syscall"
)

// Cancellation terminates each owned preview or capture worker as one process group.
func isolatePreviewProcess(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
}
