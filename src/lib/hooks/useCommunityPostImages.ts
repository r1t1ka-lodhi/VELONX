"use client";

import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";
import { secureFetch } from "@/lib/utils/csrf";

export const MAX_POST_IMAGES = 5;

export function useCommunityPostImages() {
  const pending = useRef(false);
  const [isUploading, setIsUploading] = useState(false);

  const uploadImages = useCallback(async (files: FileList, currentCount: number): Promise<string[]> => {
    if (pending.current || files.length === 0) return [];
    if (currentCount + files.length > MAX_POST_IMAGES) {
      toast.error(`You can only upload up to ${MAX_POST_IMAGES} images`);
      return [];
    }
    const selected = Array.from(files);
    const invalid = selected.find(file => !file.type.startsWith("image/") || file.size > 5 * 1024 * 1024);
    if (invalid) {
      toast.error(`${invalid.name} must be an image of 5MB or less`);
      return [];
    }

    pending.current = true;
    setIsUploading(true);
    try {
      const uploads = await Promise.allSettled(selected.map(async file => {
        const body = new FormData();
        body.append("file", file);
        body.append("folder", "velonx/community-posts");
        const response = await secureFetch("/api/upload", { method: "POST", body });
        const data = await response.json().catch(() => null);
        const url = data?.data?.url ?? data?.url;
        if (!response.ok || !data?.success || typeof url !== "string" || !url) {
          throw new Error(data?.error?.message || `Failed to upload ${file.name}`);
        }
        return url;
      }));
      const urls: string[] = [];
      for (const upload of uploads) {
        if (upload.status === "fulfilled") {
          urls.push(upload.value);
        } else {
          toast.error(upload.reason instanceof Error ? upload.reason.message : "Failed to upload an image");
        }
      }
      return urls;
    } finally {
      pending.current = false;
      setIsUploading(false);
    }
  }, []);

  return { uploadImages, isUploading };
}
