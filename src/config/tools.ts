import type { T } from "../i18n/server";

/** Dữ liệu tool không phụ thuộc ngôn ngữ. Tên/mô tả nằm ở src/i18n/locales/<lng>/tools.json */
export interface ToolDef {
  id: string;
  icon: string;
  color: string;
  disabled: boolean;
  /** Từ khóa tìm kiếm, gộp cả tiếng Việt lẫn tiếng Anh nên dùng chung cho mọi ngôn ngữ */
  keywords?: string[];
}

export interface CategoryDef {
  id: string;
  icon: string;
  tools: ToolDef[];
}

export interface Tool extends ToolDef {
  name: string;
  description: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  tools: Tool[];
}

export const toolDefs: CategoryDef[] = [
  {
    id: "format-convert",
    icon: "sync_alt",
    tools: [
      {
        id: "code-formatter",
        icon: "format_align_left",
        color: "bg-violet-500",
        disabled: false,
        keywords: ["format", "prettier", "code", "json", "javascript", "typescript", "html", "css", "markdown", "làm đẹp"]
      },
      {
        id: "json-query-converter",
        icon: "transform",
        color: "bg-teal-500",
        disabled: false,
        keywords: ["json", "query", "string", "url", "params", "convert", "chuyển đổi"]
      },
      {
        id: "timestamp-converter",
        icon: "schedule",
        color: "bg-rose-500",
        disabled: false,
        keywords: ["time", "timestamp", "unix", "epoch", "date", "ngày giờ", "convert"]
      },
      {
        id: "case-converter",
        icon: "text_fields",
        color: "bg-blue-500",
        disabled: false,
        keywords: ["case", "chữ hoa", "chữ thường", "camelcase", "snakecase", "kebabcase", "convert"]
      }
    ]
  },
  {
    id: "encoders",
    icon: "lock",
    tools: [
      {
        id: "base64",
        icon: "data_object",
        color: "bg-emerald-500",
        disabled: false,
        keywords: ["base64", "encode", "decode", "mã hóa", "giải mã"]
      },
      {
        id: "url-encoder",
        icon: "link",
        color: "bg-sky-500",
        disabled: false,
        keywords: ["url", "encode", "decode", "mã hóa", "giải mã", "link"]
      },
      {
        id: "jwt",
        icon: "lock_open",
        color: "bg-purple-500",
        disabled: false,
        keywords: ["jwt", "token", "decode", "giải mã", "json web token", "auth"]
      },
      {
        id: "hash-generator",
        icon: "tag",
        color: "bg-pink-500",
        disabled: false,
        keywords: ["hash", "md5", "sha", "hmac", "bcrypt", "argon2", "băm", "generator", "tạo"]
      },
      {
        id: "aes",
        icon: "lock",
        color: "bg-amber-500",
        disabled: false,
        keywords: ["aes", "encrypt", "decrypt", "mã hóa", "giải mã", "đối xứng", "symmetric", "gcm", "cbc"]
      },
      {
        id: "rsa",
        icon: "key",
        color: "bg-teal-500",
        disabled: false,
        keywords: ["rsa", "key", "public", "private", "pem", "bất đối xứng", "asymmetric", "sign", "verify", "chữ ký"]
      }
    ]
  },
  {
    id: "text",
    icon: "subject",
    tools: [
      {
        id: "diff-checker",
        icon: "difference",
        color: "bg-indigo-500",
        disabled: false,
        keywords: ["diff", "so sánh", "khác biệt", "compare", "text"]
      },
      {
        id: "regex-tester",
        icon: "regular_expression",
        color: "bg-purple-500",
        disabled: false,
        keywords: ["regex", "biểu thức", "chính quy", "test", "match"]
      },
      {
        id: "uuid-generator",
        icon: "fingerprint",
        color: "bg-teal-500",
        disabled: false,
      }
    ]
  },
  {
    id: "media",
    icon: "image",
    tools: [
      {
        id: "image-converter",
        icon: "image",
        color: "bg-fuchsia-500",
        disabled: false,
        keywords: ["image", "ảnh", "hình", "jpg", "jpeg", "png", "webp", "bmp", "ico", "convert", "chuyển đổi"]
      },
      {
        id: "image-to-svg",
        icon: "polyline",
        color: "bg-amber-500",
        disabled: false,
        keywords: ["svg", "vector", "vectorize", "trace", "image", "ảnh", "png", "jpg", "logo", "icon", "chuyển đổi", "vtracer"]
      },
      {
        id: "remove-background",
        icon: "auto_fix_high",
        color: "bg-rose-500",
        disabled: false,
        keywords: ["remove", "background", "xóa nền", "tách nền", "ảnh", "image", "transparent", "trong suốt", "ai"]
      }
    ]
  },
  {
    id: "network",
    icon: "cloud",
    tools: [
      {
        id: "api-tester",
        icon: "send",
        color: "bg-cyan-500",
        disabled: false,
        keywords: ["api", "postman", "request", "http", "fetch", "axios", "tester", "test", "postboy"]
      },
      {
        id: "request-builder",
        icon: "api",
        color: "bg-orange-500",
        disabled: false,
        keywords: ["request", "payload", "hmac", "json", "form", "api", "sign"]
      }
    ]
  }
];

/** Danh sách nhóm + tool đã dịch. `t` lấy từ getT(locale, "tools") hoặc useTranslation("tools") */
export function getToolCategories(t: T): Category[] {
  return toolDefs.map((c) => ({
    id: c.id,
    icon: c.icon,
    name: t(`categories.${c.id}`),
    tools: c.tools.map((tool) => ({
      ...tool,
      name: t(`tools.${tool.id}.name`),
      description: t(`tools.${tool.id}.description`),
    })),
  }));
}

export const allToolDefs = toolDefs.flatMap((c) => c.tools);
