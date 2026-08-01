import { FileText, File as FileIcon, FileEdit } from "lucide-react";

export const FILE_TYPE_META = {
  pdf: {
    label: "PDF",
    Icon: FileText,
    iconClass: "text-[#e58f8f]",
    badgeClass: "bg-danger-soft text-danger",
  },
  docx: {
    label: "DOCX",
    Icon: FileEdit,
    iconClass: "text-[#85aee9]",
    badgeClass: "bg-[rgba(133,174,233,0.14)] text-[#85aee9]",
  },
  txt: {
    label: "TXT",
    Icon: FileIcon,
    iconClass: "text-soft",
    badgeClass: "bg-raised text-soft",
  },
};

export const getFileMeta = (type) => FILE_TYPE_META[type] || FILE_TYPE_META.txt;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}
