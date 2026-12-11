#!/bin/bash
# =============================================================================
# APCP — C++ Judge with Resource Limits (Online Judge / Codeforces / VNOI)
# Shows: Time, Memory, Verdict (AC / TLE / MLE / RTE / Stopped)
# Cross-Platform: macOS (Darwin), Windows (Git Bash/MSYS2), Linux
# Supports Unlimited Time Mode (Heuristic / Output-Only) & Stress Testing
# =============================================================================

# --- Configuration (overridable via CP_* environment variables from VS Code) ---
TIME_LIMIT="${CP_TIME_LIMIT:-5}"
MEMORY_LIMIT_MB="${CP_MEMORY_LIMIT_MB:-1024}"
STACK_LIMIT="${CP_STACK_LIMIT_KB:-65536}"
CPP_STD="${CP_CPP_STD:-c++17}"
USER_COMPILER="${CP_COMPILER:-auto}"
USER_EXTRA_FLAGS="${CP_EXTRA_FLAGS:--O2 -Wall -Wextra -Wshadow}"
KEEP_EXE="${CP_KEEP_EXE:-true}"
ENABLE_WIN_COMPAT="${CP_WIN_COMPAT:-true}"
LANG_MODE="${CP_LANG:-en}"
ACCENT_RGB="${CP_ACCENT_RGB:-}"

UNLIMITED_TIME=false
if [ "$TIME_LIMIT" = "0" ] || { [[ "$TIME_LIMIT" =~ ^-?[0-9]+$ ]] && [ "$TIME_LIMIT" -le 0 ]; }; then
    UNLIMITED_TIME=true
    TIME_LIMIT=0
fi

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)
WIN_COMPAT_H="${SCRIPT_DIR}/win_compat.h"

# --- Operating System Detection ---
OS_NAME="$(uname -s 2>/dev/null || echo "Unknown")"
IS_MAC=false
IS_WINDOWS=false
IS_LINUX=false

if [[ "$OS_NAME" =~ ^Darwin ]]; then
    IS_MAC=true
elif [[ "$OS_NAME" =~ ^(MINGW|MSYS|CYGWIN) ]] || [ "$OS" = "Windows_NT" ]; then
    IS_WINDOWS=true
elif [[ "$OS_NAME" =~ ^Linux ]]; then
    IS_LINUX=true
else
    if [ -n "$WINDIR" ] || [ -n "$SYSTEMROOT" ]; then
        IS_WINDOWS=true
    else
        IS_LINUX=true
    fi
fi

# Ensure Homebrew paths (Apple Silicon & Intel) are present on macOS
if [ "$IS_MAC" = true ]; then
    export PATH="/opt/homebrew/bin:/usr/local/bin:${PATH}"
fi

# --- Platform-specific Compiler & Flags ---
EXTRA_COMPILE_FLAGS=()
if [ "$IS_MAC" = true ]; then
    if [ -n "$USER_COMPILER" ] && [ "$USER_COMPILER" != "auto" ]; then
        COMPILER="$USER_COMPILER"
    else
        if command -v g++-16 >/dev/null 2>&1; then
            COMPILER="g++-16"
        elif command -v g++-15 >/dev/null 2>&1; then
            COMPILER="g++-15"
        elif command -v g++-14 >/dev/null 2>&1; then
            COMPILER="g++-14"
        elif command -v g++-13 >/dev/null 2>&1; then
            COMPILER="g++-13"
        elif command -v g++-12 >/dev/null 2>&1; then
            COMPILER="g++-12"
        else
            COMPILER="g++"
        fi
    fi
    SDK_PATH=$(xcrun --show-sdk-path 2>/dev/null)
    if [ -n "$SDK_PATH" ]; then
        EXTRA_COMPILE_FLAGS+=("-isysroot" "${SDK_PATH}")
    fi
elif [ "$IS_WINDOWS" = true ]; then
    if [ -n "$USER_COMPILER" ] && [ "$USER_COMPILER" != "auto" ]; then
        COMPILER="$USER_COMPILER"
    else
        COMPILER="g++"
    fi
    # Convert MB stack limit to bytes for MinGW linker (ulimit -s cannot raise .exe stack on Windows)
    STACK_BYTES=$((STACK_LIMIT * 1024))
    EXTRA_COMPILE_FLAGS+=("-Wl,--stack,${STACK_BYTES}")
else
    if [ -n "$USER_COMPILER" ] && [ "$USER_COMPILER" != "auto" ]; then
        COMPILER="$USER_COMPILER"
    else
        COMPILER="g++"
    fi
fi

# --- Detect Python command for precise timing ---
if command -v python3 >/dev/null 2>&1; then
    PYTHON_CMD="python3"
elif command -v python >/dev/null 2>&1; then
    PYTHON_CMD="python"
elif command -v py >/dev/null 2>&1; then
    PYTHON_CMD="py"
else
    PYTHON_CMD=""
fi

MEMORY_LIMIT_KB=$((MEMORY_LIMIT_MB * 1024))
MEMORY_LIMIT_BYTES=$((MEMORY_LIMIT_MB * 1024 * 1024))

# --- Colors for output ---
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color
BOLD='\033[1m'
DIM='\033[2m'

if [[ "$ACCENT_RGB" =~ ^[0-9]{1,3}\;[0-9]{1,3}\;[0-9]{1,3}$ ]]; then
    ACCENT="\033[38;2;${ACCENT_RGB}m"
else
    ACCENT="${CYAN}"
fi

# --- Input validation ---
if [ -z "$1" ]; then
    echo -e "${RED}✗ Error: No source file provided${NC}"
    echo "Usage: $0 <source_file.cpp>"
    exit 1
fi

# Use "$*" to reconstruct paths containing spaces if split by caller
SOURCE_FILE="$*"
DIR=$(cd "$(dirname "$SOURCE_FILE")" 2>/dev/null && pwd)
if [ -z "$DIR" ]; then
    DIR=$(dirname "$SOURCE_FILE")
fi
FILENAME=$(basename "$SOURCE_FILE")
BASENAME="${FILENAME%.*}"

# Always emit .exe so stress-test generators calling system("code.exe") work identically on all OSes
EXECUTABLE="${DIR}/${BASENAME}.exe"

TIME_LOG=$(mktemp 2>/dev/null || mktemp -t cpp_runner_time.XXXXXX 2>/dev/null || echo "/tmp/cpp_runner_time_$$")

# --- Verify compiler exists & check for Apple Clang masquerading as g++ ---
if ! command -v "$COMPILER" >/dev/null 2>&1; then
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${RED}✗ Lỗi: Không tìm thấy trình biên dịch '${COMPILER}'.${NC}"
        echo -e "${YELLOW}  → Hãy mở Command Palette (Cmd+Shift+P / Ctrl+Shift+P) và chạy \"APCP: Setup C++17 Environment\".${NC}"
    else
        echo -e "${RED}✗ Error: Compiler '${COMPILER}' not found.${NC}"
        echo -e "${YELLOW}  → Open Command Palette (Cmd+Shift+P / Ctrl+Shift+P) and run \"APCP: Setup C++17 Environment\".${NC}"
    fi
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    rm -f "$TIME_LOG"
    exit 1
fi

if [ "$IS_MAC" = true ]; then
    if "$COMPILER" --version 2>&1 | grep -qi "clang"; then
        if grep -Eq '#[[:space:]]*include[[:space:]]*<bits/stdc\+\+\.h>' "$SOURCE_FILE" 2>/dev/null; then
            echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
            if [ "$LANG_MODE" = "vi" ]; then
                echo -e "${RED}✗ Lỗi: '${COMPILER}' trên máy bạn là Apple Clang, không hỗ trợ <bits/stdc++.h>.${NC}"
                echo -e "${YELLOW}  → Hãy mở Command Palette (Cmd+Shift+P) và chạy \"APCP: Setup C++17 Environment\" để cài GNU GCC qua Homebrew.${NC}"
            else
                echo -e "${RED}✗ Error: '${COMPILER}' is Apple Clang, which does not include <bits/stdc++.h>.${NC}"
                echo -e "${YELLOW}  → Open Command Palette (Cmd+Shift+P) and run \"APCP: Setup C++17 Environment\" to install GNU GCC via Homebrew.${NC}"
            fi
            echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
            rm -f "$TIME_LOG"
            exit 1
        fi
    fi
fi

# --- Detect stress-test / generator file (calls system(...)) ---
IS_STRESS_TEST=false
if grep -Eq '^[[:space:]]*([^/]|/[^/])*system[[:space:]]*\(' "$SOURCE_FILE" 2>/dev/null; then
    IS_STRESS_TEST=true
fi

# --- Compilation ---
echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD}⚙ Compiling${NC} ${FILENAME} (${COMPILER}) ..."

COMPILE_ARGS=("-std=${CPP_STD}")
if [ -n "$USER_EXTRA_FLAGS" ]; then
    read -r -a EXTRA_USER_ARR <<< "$USER_EXTRA_FLAGS"
    COMPILE_ARGS+=("${EXTRA_USER_ARR[@]}")
fi
if [ ${#EXTRA_COMPILE_FLAGS[@]} -gt 0 ]; then
    COMPILE_ARGS+=("${EXTRA_COMPILE_FLAGS[@]}")
fi

# Inject Windows compatibility shim for system("fc ...") & system("*.exe") on macOS/Linux
if [ "$IS_WINDOWS" = false ] && [ "$ENABLE_WIN_COMPAT" = "true" ] && [ "$IS_STRESS_TEST" = true ] && [ -f "$WIN_COMPAT_H" ]; then
    COMPILE_ARGS+=("-include" "$WIN_COMPAT_H")
fi

"$COMPILER" "${COMPILE_ARGS[@]}" "$SOURCE_FILE" -o "$EXECUTABLE" 2>&1
COMPILE_STATUS=$?

if [ $COMPILE_STATUS -ne 0 ]; then
    echo -e "${RED}✗ Compilation Error (CE)${NC}"
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    rm -f "$TIME_LOG"
    exit 1
fi

echo -e "${GREEN}✓ Compiled successfully${NC}"
echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
if [ "$UNLIMITED_TIME" = true ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        TIME_LIMIT_LABEL="∞ (Không giới hạn)"
    else
        TIME_LIMIT_LABEL="∞ (No Limit)"
    fi
else
    TIME_LIMIT_LABEL="${TIME_LIMIT}s"
fi
echo -e "${DIM}  Time Limit : ${TIME_LIMIT_LABEL}  |  Memory Limit : ${MEMORY_LIMIT_MB} MB  |  Stack : $((STACK_LIMIT / 1024)) MB${NC}"
echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# --- Detect input file used by fopen(..., "r") or freopen(..., "r", stdin) in source ---
detect_input_file() {
    local src="$1" line var ext name
    line=$(grep -E '^[[:space:]]*([^/]|/[^/])*f(re)?open[[:space:]]*\(' "$src" | grep -m1 -E '"r[a-z]*"' | tr -d '\r')
    [ -z "$line" ] && return
    # Literal file name: fopen("ABC.INP", "r") / freopen("ABC.INP", "r", stdin)
    name=$(echo "$line" | sed -nE 's/.*f(re)?open[[:space:]]*\([[:space:]]*"([^"]+)".*/\2/p' | tr -d '\r')
    if [ -n "$name" ]; then echo "$name"; return; fi
    # Macro/variable + extension: fopen(task".INP", "r") / freopen(task".INP", "r", stdin)
    var=$(echo "$line" | sed -nE 's/.*f(re)?open[[:space:]]*\([[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*"[^"]*".*/\2/p' | tr -d '\r')
    ext=$(echo "$line" | sed -nE 's/.*f(re)?open[[:space:]]*\([[:space:]]*[A-Za-z_][A-Za-z0-9_]*[[:space:]]*"([^"]*)".*/\2/p' | tr -d '\r')
    [ -z "$var" ] && return
    name=$(grep -m1 -E "#[[:space:]]*define[[:space:]]+${var}[[:space:]]+\"" "$src" | sed -nE 's/.*"([^"]*)".*/\1/p' | tr -d '\r')
    if [ -z "$name" ]; then
        name=$(grep -m1 -E "[^A-Za-z0-9_]${var}[[:space:]]*(\[[^]]*\])?[[:space:]]*=[[:space:]]*\"" "$src" | sed -nE 's/.*"([^"]*)".*/\1/p' | tr -d '\r')
    fi
    [ -n "$name" ] && echo "${name}${ext}"
}

INPUT_FILE=$(detect_input_file "$SOURCE_FILE")

# Change to the directory containing the source file so fopen & system() run in the right folder
cd "$DIR" || exit 1

# Interactive / Stress-test mode: disable Time Limit watchdog
INTERACTIVE=false
if [ "$IS_STRESS_TEST" = true ] || [ -z "$INPUT_FILE" ] || [ ! -r "$INPUT_FILE" ]; then
    INTERACTIVE=true
fi

if [ "$IS_STRESS_TEST" = true ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${YELLOW}🧪 Chế độ sinh test / tự chấm (Stress Test)${NC}"
        echo -e "${DIM}  (Time Limit tắt, hỗ trợ system(\"*.exe\") & system(\"fc ...\"), nhấn Ctrl+C để dừng)${NC}"
    else
        echo -e "${YELLOW}🧪 Stress-Test / Judge Mode${NC}"
        echo -e "${DIM}  (Time Limit disabled; supports system(\"*.exe\") & system(\"fc ...\"); press Ctrl+C to stop)${NC}"
    fi
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
elif [ "$INTERACTIVE" = true ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        if [ -n "$INPUT_FILE" ]; then
            echo -e "${YELLOW}⚠ Không tìm thấy / không mở được '${INPUT_FILE}' → nhập dữ liệu từ terminal${NC}"
        else
            echo -e "${YELLOW}⌨ Không dùng file input → nhập dữ liệu từ terminal${NC}"
        fi
        echo -e "${DIM}  (Time Limit tắt ở chế độ này, nhấn Ctrl+D hoặc Ctrl+Z để kết thúc input)${NC}"
    else
        if [ -n "$INPUT_FILE" ]; then
            echo -e "${YELLOW}⚠ Input file '${INPUT_FILE}' not found / unreadable → reading from terminal${NC}"
        else
            echo -e "${YELLOW}⌨ No input file detected → reading from terminal${NC}"
        fi
        echo -e "${DIM}  (Time Limit disabled in interactive mode; press Ctrl+D or Ctrl+Z to end input)${NC}"
    fi
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
elif [ "$UNLIMITED_TIME" = true ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${YELLOW}∞ Chế độ Không giới hạn thời gian (Heuristic / Output-Only)${NC}"
        echo -e "${DIM}  (Tắt Time Limit; vẫn giữ giới hạn RAM ${MEMORY_LIMIT_MB} MB an toàn; nhấn Ctrl+C hoặc Stop để dừng)${NC}"
    else
        echo -e "${YELLOW}∞ Unlimited Time Mode (Heuristic / Output-Only)${NC}"
        echo -e "${DIM}  (No Time Limit watchdog; Memory Limit ${MEMORY_LIMIT_MB} MB active; press Ctrl+C or Stop to interrupt)${NC}"
    fi
    echo -e "${DIM}  📄 Input file: ${INPUT_FILE}${NC}"
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
else
    echo -e "${DIM}  📄 Input file: ${INPUT_FILE}${NC}"
    echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
fi

# Timestamp helper
get_now_ts() {
    if [ -n "$PYTHON_CMD" ]; then
        $PYTHON_CMD -c "import time; print(time.time())" 2>/dev/null
    else
        date +%s
    fi
}

USER_STOPPED=false

stop_child_tree() {
    USER_STOPPED=true
    if [ -n "$PID" ]; then
        # Send SIGINT to child process group first so /usr/bin/time flushes Peak RAM to $TIME_LOG
        kill -INT -- -"$PID" 2>/dev/null || kill -INT "$PID" 2>/dev/null
        pkill -INT -P "$PID" 2>/dev/null
        if [ "$IS_WINDOWS" = true ]; then
            taskkill //F //T //PID "$PID" 2>/dev/null
            taskkill //F //IM "${BASENAME}.exe" 2>/dev/null
        fi
        sleep 0.15
        if kill -0 "$PID" 2>/dev/null; then
            kill -TERM -- -"$PID" 2>/dev/null || kill -TERM "$PID" 2>/dev/null
            pkill -TERM -P "$PID" 2>/dev/null
            sleep 0.15
        fi
        if kill -0 "$PID" 2>/dev/null; then
            kill -9 -- -"$PID" 2>/dev/null || kill -9 "$PID" 2>/dev/null
            pkill -9 -P "$PID" 2>/dev/null
        fi
    fi
    if [ -n "$WATCHDOG_PID" ]; then
        kill -9 -- -"$WATCHDOG_PID" 2>/dev/null || kill "$WATCHDOG_PID" 2>/dev/null
    fi
}

START_TIME=$(get_now_ts)

if [ "$INTERACTIVE" = true ]; then
    # Run in foreground with stdin attached to the terminal
    if { : < /dev/tty; } 2>/dev/null; then
        STDIN_SRC=/dev/tty
    else
        STDIN_SRC=/dev/stdin
    fi

    if [ "$IS_MAC" = true ]; then
        (
            ulimit -v $((MEMORY_LIMIT_KB * 2)) 2>/dev/null
            ulimit -s $STACK_LIMIT 2>/dev/null
            exec /usr/bin/time -l -o "$TIME_LOG" "$EXECUTABLE"
        ) < "$STDIN_SRC"
        EXIT_CODE=$?
    elif [ "$IS_LINUX" = true ]; then
        (
            ulimit -v $((MEMORY_LIMIT_KB * 2)) 2>/dev/null
            ulimit -s $STACK_LIMIT 2>/dev/null
            if [ -x /usr/bin/time ]; then
                exec /usr/bin/time -v -o "$TIME_LOG" "$EXECUTABLE"
            else
                exec "$EXECUTABLE"
            fi
        ) < "$STDIN_SRC"
        EXIT_CODE=$?
    else
        # Windows
        "$EXECUTABLE" < "$STDIN_SRC"
        EXIT_CODE=$?
    fi
else
    # Start background job in its own process group so Ctrl+C / Stop cleans up the entire tree
    set -m 2>/dev/null
    if [ "$IS_MAC" = true ]; then
        (
            ulimit -v $((MEMORY_LIMIT_KB * 2)) 2>/dev/null
            ulimit -s $STACK_LIMIT 2>/dev/null
            exec /usr/bin/time -l -o "$TIME_LOG" "$EXECUTABLE"
        ) &
        PID=$!
    elif [ "$IS_LINUX" = true ]; then
        (
            ulimit -v $((MEMORY_LIMIT_KB * 2)) 2>/dev/null
            ulimit -s $STACK_LIMIT 2>/dev/null
            if [ -x /usr/bin/time ]; then
                exec /usr/bin/time -v -o "$TIME_LOG" "$EXECUTABLE"
            else
                exec "$EXECUTABLE"
            fi
        ) &
        PID=$!
    else
        # Windows: Run directly or via python to track peak memory if available
        if [ -n "$PYTHON_CMD" ]; then
            (
                $PYTHON_CMD -c '
import sys, subprocess, ctypes
from ctypes import wintypes
class PMC(ctypes.Structure):
    _fields_ = [
        ("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t), ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t), ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t), ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t), ("PeakPagefileUsage", ctypes.c_size_t)
    ]
exe = sys.argv[1]
log = sys.argv[2]
p = None
def write_mem(proc):
    if proc is None:
        return
    pmc = PMC()
    pmc.cb = ctypes.sizeof(PMC)
    try:
        ctypes.windll.psapi.GetProcessMemoryInfo(proc._handle, ctypes.byref(pmc), ctypes.sizeof(PMC))
        with open(log, "w") as f:
            f.write(str(pmc.PeakWorkingSetSize))
    except Exception:
        pass
try:
    p = subprocess.Popen([exe])
    p.wait()
    write_mem(p)
    sys.exit(p.returncode)
except KeyboardInterrupt:
    if p is not None:
        try:
            p.terminate()
            p.wait(timeout=1)
        except Exception:
            p.kill()
        write_mem(p)
    sys.exit(130)
except Exception:
    sys.exit(1)
' "$EXECUTABLE" "$TIME_LOG"
            ) &
            PID=$!
        else
            "$EXECUTABLE" &
            PID=$!
        fi
    fi

    WATCHDOG_PID=""
    if [ "$UNLIMITED_TIME" = false ]; then
        # Watchdog: kill process group after TIME_LIMIT seconds
        (
            sleep "$TIME_LIMIT"
            kill -9 -- -"$PID" 2>/dev/null || kill -9 "$PID" 2>/dev/null
            pkill -9 -P "$PID" 2>/dev/null
            if [ "$IS_WINDOWS" = true ]; then
                taskkill //F //T //PID "$PID" 2>/dev/null
                taskkill //F //IM "${BASENAME}.exe" 2>/dev/null
            fi
        ) &
        WATCHDOG_PID=$!
    fi
    set +m 2>/dev/null

    trap 'stop_child_tree' INT TERM

    EXIT_CODE=0
    while true; do
        wait "$PID" 2>/dev/null
        WAIT_RC=$?
        if kill -0 "$PID" 2>/dev/null; then
            continue
        fi
        if [ $WAIT_RC -ne 127 ]; then
            EXIT_CODE=$WAIT_RC
        fi
        break
    done

    trap - INT TERM

    # Kill the watchdog if the process finished before timeout
    if [ -n "$WATCHDOG_PID" ]; then
        kill -9 -- -"$WATCHDOG_PID" 2>/dev/null || kill "$WATCHDOG_PID" 2>/dev/null
        wait "$WATCHDOG_PID" 2>/dev/null
    fi
fi

END_TIME=$(get_now_ts)
if [ -n "$PYTHON_CMD" ]; then
    ELAPSED=$($PYTHON_CMD -c "print(f'{${END_TIME} - ${START_TIME}:.3f}')" 2>/dev/null || echo "0.000")
else
    ELAPSED="$((END_TIME - START_TIME)).000"
fi

# --- Extract peak memory from log ---
PEAK_MEM_BYTES=""
if [ "$IS_MAC" = true ]; then
    PEAK_MEM_BYTES=$(grep "maximum resident set size" "$TIME_LOG" 2>/dev/null | awk '{print $1}')
elif [ "$IS_LINUX" = true ]; then
    PEAK_MEM_KB=$(grep -i "Maximum resident set size" "$TIME_LOG" 2>/dev/null | awk -F': ' '{print $2}' | tr -d ' ')
    if [ -n "$PEAK_MEM_KB" ]; then
        PEAK_MEM_BYTES=$((PEAK_MEM_KB * 1024))
    fi
elif [ "$IS_WINDOWS" = true ]; then
    if [ -s "$TIME_LOG" ]; then
        VAL=$(cat "$TIME_LOG" 2>/dev/null | tr -d '\r\n ')
        if [[ "$VAL" =~ ^[0-9]+$ ]]; then
            PEAK_MEM_BYTES="$VAL"
        fi
    fi
fi

if [ -z "$PEAK_MEM_BYTES" ] || [ "$PEAK_MEM_BYTES" = "0" ]; then
    PEAK_MEM_DISPLAY="N/A"
else
    PEAK_MEM_KB=$((PEAK_MEM_BYTES / 1024))
    if [ $PEAK_MEM_KB -lt 1024 ]; then
        PEAK_MEM_DISPLAY="${PEAK_MEM_KB} KB"
    else
        if [ -n "$PYTHON_CMD" ]; then
            PEAK_MEM_MB=$($PYTHON_CMD -c "print(f'{${PEAK_MEM_BYTES} / 1024 / 1024:.2f}')")
            PEAK_MEM_DISPLAY="${PEAK_MEM_MB} MB"
        else
            PEAK_MEM_DISPLAY="$((PEAK_MEM_KB / 1024)) MB"
        fi
    fi
fi

# Check if memory exceeded
MEM_EXCEEDED=false
if [ -n "$PEAK_MEM_BYTES" ] && [ "$PEAK_MEM_BYTES" != "0" ]; then
    if [ "$PEAK_MEM_BYTES" -gt "$MEMORY_LIMIT_BYTES" ] 2>/dev/null; then
        MEM_EXCEEDED=true
    fi
fi

echo ""
echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# --- Verdict ---
if [ -n "$PYTHON_CMD" ]; then
    ELAPSED_INT=$($PYTHON_CMD -c "print(int(float('${ELAPSED}') + 0.5))" 2>/dev/null || echo "0")
else
    ELAPSED_INT="${ELAPSED%.*}"
    [ -z "$ELAPSED_INT" ] && ELAPSED_INT=0
fi

if [ "$MEM_EXCEEDED" = true ]; then
    echo -e "${RED}${BOLD}✗ Memory Limit Exceeded (MLE)${NC}"
elif [ "$USER_STOPPED" = true ] || [ $EXIT_CODE -eq 130 ] || [ $EXIT_CODE -eq 2 ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${YELLOW}${BOLD}⏹ Đã dừng bởi người dùng (Ngắt thủ công)${NC}"
    else
        echo -e "${YELLOW}${BOLD}⏹ Stopped by user (Interrupted)${NC}"
    fi
elif [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}${BOLD}✓ Accepted (AC)${NC}"
elif [ $EXIT_CODE -eq 137 ] || [ $EXIT_CODE -eq 9 ]; then
    if [ "$INTERACTIVE" = false ] && [ "$UNLIMITED_TIME" = false ] && [ "$ELAPSED_INT" -ge "$TIME_LIMIT" ]; then
        echo -e "${RED}${BOLD}✗ Time Limit Exceeded (TLE)${NC}"
    else
        echo -e "${RED}${BOLD}✗ Memory Limit Exceeded (MLE)${NC}"
    fi
# Segmentation Fault (macOS/Linux/Windows 0xC0000005)
elif [ $EXIT_CODE -eq 139 ] || [ $EXIT_CODE -eq 11 ] || [ $EXIT_CODE -eq 3221225477 ] || [ $EXIT_CODE -eq -1073741819 ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Segmentation Fault (Truy cập bộ nhớ không hợp lệ)"
    else
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Segmentation Fault (Invalid memory access)"
    fi
# Stack Overflow (Windows 0xC00000FD)
elif [ $EXIT_CODE -eq 3221225725 ] || [ $EXIT_CODE -eq -1073741571 ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Stack Overflow (Đệ quy quá sâu / Tràn stack)"
    else
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Stack Overflow (Deep recursion)"
    fi
# Division by zero (macOS/Linux/Windows 0xC0000094)
elif [ $EXIT_CODE -eq 136 ] || [ $EXIT_CODE -eq 8 ] || [ $EXIT_CODE -eq 3221225620 ] || [ $EXIT_CODE -eq -1073741676 ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Floating point exception (Chia cho 0)"
    else
        echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Floating point exception (Division by zero)"
    fi
# Aborted assertion failed
elif [ $EXIT_CODE -eq 134 ] || [ $EXIT_CODE -eq 6 ] || [ $EXIT_CODE -eq 3221225478 ] || [ $EXIT_CODE -eq -1073741818 ]; then
    echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — Aborted (assertion failed)"
else
    echo -e "${RED}${BOLD}✗ Runtime Error (RTE)${NC} — exit code: ${EXIT_CODE}"
fi

if [ "$IS_STRESS_TEST" = true ]; then
    echo -e "  ${ACCENT}⏱ Time   :${NC} ${ELAPSED}s"
elif [ "$INTERACTIVE" = true ]; then
    if [ "$LANG_MODE" = "vi" ]; then
        echo -e "  ${ACCENT}⏱ Time   :${NC} ${ELAPSED}s ${DIM}(gồm cả thời gian nhập)${NC}"
    else
        echo -e "  ${ACCENT}⏱ Time   :${NC} ${ELAPSED}s ${DIM}(includes typing time)${NC}"
    fi
else
    echo -e "  ${ACCENT}⏱ Time   :${NC} ${ELAPSED}s"
fi
echo -e "  ${ACCENT}💾 Memory :${NC} ${PEAK_MEM_DISPLAY}"
echo -e "${ACCENT}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# --- Cleanup ---
rm -f "$TIME_LOG"
if [ "$KEEP_EXE" != "true" ]; then
    rm -f "$EXECUTABLE"
fi

exit $EXIT_CODE
