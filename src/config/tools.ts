export interface Tool {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  disabled: boolean;
  keywords?: string[];
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  tools: Tool[];
}

export const toolCategories: Category[] = [
  {
    id: "format-convert",
    name: "Format & Convert",
    icon: "sync_alt",
    tools: [
      {
        id: "code-formatter",
        name: "Code Formatter",
        description: "Format và làm đẹp code JSON, JS, TS, HTML, CSS, Markdown. Hỗ trợ dán code hoặc tải file.",
        icon: "format_align_left",
        color: "bg-violet-500",
        disabled: false,
        keywords: ["format", "prettier", "code", "json", "javascript", "typescript", "html", "css", "markdown", "làm đẹp"]
      },
      {
        id: "json-query-converter",
        name: "JSON ↔ Query String",
        description: "Convert 2 chiều giữa JSON và URL Query String.",
        icon: "transform",
        color: "bg-teal-500",
        disabled: false,
        keywords: ["json", "query", "string", "url", "params", "convert", "chuyển đổi"]
      },
      {
        id: "timestamp-converter",
        name: "Unix Timestamp",
        description: "Convert qua lại giữa Unix Timestamp và ngày giờ.",
        icon: "schedule",
        color: "bg-rose-500",
        disabled: false,
        keywords: ["time", "timestamp", "unix", "epoch", "date", "ngày giờ", "convert"]
      },
      {
        id: "case-converter",
        name: "Case Converter",
        description: "Convert text sang camelCase, snake_case, kebab-case, v.v.",
        icon: "text_fields",
        color: "bg-blue-500",
        disabled: false,
        keywords: ["case", "chữ hoa", "chữ thường", "camelcase", "snakecase", "kebabcase", "convert"]
      }
    ]
  },
  {
    id: "encoders",
    name: "Encode & Crypto",
    icon: "lock",
    tools: [
      {
        id: "base64",
        name: "Base64 Encoder",
        description: "Encode và decode chuỗi Base64 dễ dàng.",
        icon: "data_object",
        color: "bg-emerald-500",
        disabled: false,
        keywords: ["base64", "encode", "decode", "mã hóa", "giải mã"]
      },
      {
        id: "url-encoder",
        name: "URL Encoder",
        description: "Encode và decode chuỗi URL (encodeURIComponent).",
        icon: "link",
        color: "bg-sky-500",
        disabled: false,
        keywords: ["url", "encode", "decode", "mã hóa", "giải mã", "link"]
      },
      {
        id: "jwt",
        name: "JWT Decoder",
        description: "Decode JWT để xem header và payload.",
        icon: "lock_open",
        color: "bg-purple-500",
        disabled: false,
        keywords: ["jwt", "token", "decode", "giải mã", "json web token", "auth"]
      },
      {
        id: "hash-generator",
        name: "Hash Generator",
        description: "Tạo hash MD5, SHA, HMAC, bcrypt, Argon2 tức thì.",
        icon: "tag",
        color: "bg-pink-500",
        disabled: false,
        keywords: ["hash", "md5", "sha", "hmac", "bcrypt", "argon2", "băm", "generator", "tạo"]
      },
      {
        id: "aes",
        name: "AES Encrypt/Decrypt",
        description: "Encrypt và decrypt AES (GCM, CBC, CTR) với key 128/192/256 bit.",
        icon: "lock",
        color: "bg-amber-500",
        disabled: false,
        keywords: ["aes", "encrypt", "decrypt", "mã hóa", "giải mã", "đối xứng", "symmetric", "gcm", "cbc"]
      },
      {
        id: "rsa",
        name: "RSA Key Pair",
        description: "Generate RSA key pair, encrypt/decrypt, sign và verify signature.",
        icon: "key",
        color: "bg-teal-500",
        disabled: false,
        keywords: ["rsa", "key", "public", "private", "pem", "bất đối xứng", "asymmetric", "sign", "verify", "chữ ký"]
      }
    ]
  },
  {
    id: "text",
    name: "Text & Dev Utils",
    icon: "subject",
    tools: [
      {
        id: "diff-checker",
        name: "Diff Checker",
        description: "So sánh 2 đoạn text và tìm điểm khác biệt (diff).",
        icon: "difference",
        color: "bg-indigo-500",
        disabled: false,
        keywords: ["diff", "so sánh", "khác biệt", "compare", "text"]
      },
      {
        id: "regex-tester",
        name: "Regex Tester",
        description: "Test và debug Regular Expressions (regex) trực tiếp.",
        icon: "regular_expression",
        color: "bg-purple-500",
        disabled: false,
        keywords: ["regex", "biểu thức", "chính quy", "test", "match"]
      },
      {
        id: "uuid-generator",
        name: "UUID Generator",
        description: "Generate UUID v4 và v7 ngẫu nhiên với nhiều format.",
        icon: "fingerprint",
        color: "bg-teal-500",
        disabled: false,
      }
    ]
  },
  {
    id: "media",
    name: "Media",
    icon: "image",
    tools: [
      {
        id: "image-converter",
        name: "Image Converter",
        description: "Chuyển đổi ảnh JPG, PNG, WebP, BMP, ICO ngay trên trình duyệt, hỗ trợ nhiều file.",
        icon: "image",
        color: "bg-fuchsia-500",
        disabled: false,
        keywords: ["image", "ảnh", "hình", "jpg", "jpeg", "png", "webp", "bmp", "ico", "convert", "chuyển đổi"]
      },
      {
        id: "image-to-svg",
        name: "Image to SVG",
        description: "Chuyển ảnh JPG, PNG, WebP sang SVG vector thật sự bằng VTracer, chạy ngay trên trình duyệt.",
        icon: "polyline",
        color: "bg-amber-500",
        disabled: false,
        keywords: ["svg", "vector", "vectorize", "trace", "image", "ảnh", "png", "jpg", "logo", "icon", "chuyển đổi", "vtracer"]
      },
      {
        id: "remove-background",
        name: "Remove Background",
        description: "Xóa nền ảnh bằng AI chạy ngay trên trình duyệt, không upload ảnh.",
        icon: "auto_fix_high",
        color: "bg-rose-500",
        disabled: false,
        keywords: ["remove", "background", "xóa nền", "tách nền", "ảnh", "image", "transparent", "trong suốt", "ai"]
      }
    ]
  },
  {
    id: "network",
    name: "Network & API",
    icon: "cloud",
    tools: [
      {
        id: "api-tester",
        name: "Postboy",
        description: "Gửi HTTP request và test API ngay trên trình duyệt.",
        icon: "send",
        color: "bg-cyan-500",
        disabled: false,
        keywords: ["api", "postman", "request", "http", "fetch", "axios", "tester", "test", "postboy"]
      },
      {
        id: "request-builder",
        name: "Request Builder",
        description: "Build payload (JSON/Form) và generate HMAC signature.",
        icon: "api",
        color: "bg-orange-500",
        disabled: false,
        keywords: ["request", "payload", "hmac", "json", "form", "api", "sign"]
      }
    ]
  }
];

export const allTools = toolCategories.flatMap(c => c.tools);
