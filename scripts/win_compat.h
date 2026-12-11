#ifndef __CP_WIN_COMPAT_H__
#define __CP_WIN_COMPAT_H__

// =============================================================================
// Windows system() compatibility layer for macOS / Linux (Competitive Programming)
// Automatically force-included by .vscode/run_cpp.sh on macOS/Linux when the
// source file calls system(...). Not included on Windows.
//
// Allows writing standard Windows/Code::Blocks stress-test code unchanged:
//   system("code.exe");
//   system("code_trau.exe");
//   if (system("fc code.out code.ans") != 0) ...
// =============================================================================

#if defined(__cplusplus) && !defined(_WIN32)
#include <cctype>
#include <cstdlib>
#include <string>
#include <sys/stat.h>
#include <vector>

namespace __cp_win_compat {

inline std::string to_lower(std::string s) {
    for (char& c : s) {
        c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    }
    return s;
}

inline bool file_exists(const std::string& path) {
    struct stat st;
    return stat(path.c_str(), &st) == 0 && !S_ISDIR(st.st_mode);
}

inline std::vector<std::string> split_tokens(const std::string& s) {
    std::vector<std::string> toks;
    size_t i = 0, n = s.size();
    while (i < n) {
        while (i < n && std::isspace(static_cast<unsigned char>(s[i]))) ++i;
        if (i >= n) break;
        std::string tok;
        while (i < n && !std::isspace(static_cast<unsigned char>(s[i]))) {
            if (s[i] == '"' || s[i] == '\'') {
                char q = s[i++];
                tok.push_back(q);
                while (i < n && s[i] != q) tok.push_back(s[i++]);
                if (i < n) tok.push_back(s[i++]);
            } else {
                tok.push_back(s[i++]);
            }
        }
        toks.push_back(tok);
    }
    return toks;
}

inline std::string replace_nul(const std::string& tok) {
    std::string lo = to_lower(tok);
    if (lo == "nul") return "/dev/null";
    if (lo == ">nul") return ">/dev/null";
    if (lo == ">>nul") return ">>/dev/null";
    if (lo == "2>nul") return "2>/dev/null";
    if (lo == "1>nul") return "1>/dev/null";
    if (lo == "<nul") return "</dev/null";
    return tok;
}

inline std::string unquote(const std::string& s) {
    if (s.size() >= 2 &&
        ((s.front() == '"' && s.back() == '"') || (s.front() == '\'' && s.back() == '\''))) {
        return s.substr(1, s.size() - 2);
    }
    return s;
}

inline std::string join_tokens(const std::vector<std::string>& toks) {
    std::string out;
    for (size_t i = 0; i < toks.size(); ++i) {
        if (i > 0) out += " ";
        out += toks[i];
    }
    return out;
}

inline std::string translate_cmd(const char* raw_cmd) {
    if (!raw_cmd) return "";
    std::vector<std::string> toks = split_tokens(raw_cmd);
    if (toks.empty()) return raw_cmd;

    // Translate Windows "> nul" / "2> nul" / "< nul" to /dev/null
    for (size_t i = 0; i < toks.size(); ++i) {
        if (i > 0) {
            const std::string& prev = toks[i - 1];
            if ((prev == ">" || prev == ">>" || prev == "2>" || prev == "1>" || prev == "<") &&
                to_lower(toks[i]) == "nul") {
                toks[i] = "/dev/null";
                continue;
            }
        }
        toks[i] = replace_nul(toks[i]);
    }

    std::string first_unquoted = unquote(toks[0]);
    std::string first_lo = to_lower(first_unquoted);

    // 1. Windows "fc" -> POSIX "diff" (or "cmp" for /b)
    if (first_lo == "fc" || first_lo == "fc.exe") {
        bool binary = false;
        bool ignore_all_ws = false;
        bool ignore_case = false;
        std::vector<std::string> rest;

        for (size_t i = 1; i < toks.size(); ++i) {
            std::string tlo = to_lower(toks[i]);
            if (tlo == "/w") {
                ignore_all_ws = true;
            } else if (tlo == "/c") {
                ignore_case = true;
            } else if (tlo == "/b") {
                binary = true;
            } else if (!tlo.empty() && tlo[0] == '/' && tlo.size() <= 4 && !file_exists(toks[i])) {
                // Ignore other Windows fc switches (/l, /n, /a, /u, /t, ...)
                continue;
            } else {
                rest.push_back(toks[i]);
            }
        }

        std::string out = binary ? "cmp" : "diff";
        if (!binary) {
            out += ignore_all_ws ? " -wB --strip-trailing-cr" : " -bB --strip-trailing-cr";
            if (ignore_case) out += " -i";
        }
        for (const auto& arg : rest) out += " " + arg;
        return out;
    }

    // 2. Windows "cls" -> "clear"
    if (first_lo == "cls") {
        return "clear";
    }

    // 3. Local executable ending with ".exe": "code.exe", ".\code.exe", "sub\code.exe"
    if (first_lo.size() > 4 && first_lo.substr(first_lo.size() - 4) == ".exe") {
        std::string p = first_unquoted;
        for (char& c : p) {
            if (c == '\\') c = '/';
        }
        std::string no_ext = p.substr(0, p.size() - 4);
        bool has_slash = (p.find('/') != std::string::npos);

        std::string resolved;
        if (file_exists(p)) {
            resolved = has_slash ? p : ("./" + p);
        } else if (file_exists(no_ext)) {
            resolved = has_slash ? no_ext : ("./" + no_ext);
        } else {
            resolved = has_slash ? p : ("./" + p);
        }

        if (resolved.find(' ') != std::string::npos) {
            resolved = "\"" + resolved + "\"";
        }
        toks[0] = resolved;
        return join_tokens(toks);
    }

    return join_tokens(toks);
}

inline int compat_system(const char* cmd) {
    if (!cmd) return std::system(nullptr);
    std::string translated = translate_cmd(cmd);
    return std::system(translated.c_str());
}

}  // namespace __cp_win_compat

inline int __cp_win_compat_system(const char* cmd) {
    return __cp_win_compat::compat_system(cmd);
}

namespace std {
using ::__cp_win_compat_system;
}

#define system(cmd) __cp_win_compat_system(cmd)

#endif  // defined(__cplusplus) && !defined(_WIN32)
#endif  // __CP_WIN_COMPAT_H__
