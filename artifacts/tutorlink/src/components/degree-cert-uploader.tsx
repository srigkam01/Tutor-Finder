import { useState } from "react";
import type { ReactNode } from "react";
import { Upload, FileCheck2, Loader2 } from "lucide-react";
import { ObjectUploader } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";

export interface UploadedFile {
  objectPath: string;
  fileName: string;
}

interface DegreeCertUploaderProps {
  onUploaded: (file: UploadedFile) => void;
  buttonLabel?: ReactNode;
  maxSizeBytes?: number;
}

/**
 * Wraps the generic ObjectUploader to:
 *   1. Call POST /api/storage/uploads/request-url for each file → get a
 *      one-time presigned PUT URL + the canonical objectPath we'll later
 *      use to read the file back.
 *   2. Stash filename so the admin moderation queue can show it.
 *   3. Bubble up the {objectPath, fileName} pair after success so the parent
 *      can either submit it as a verification immediately, or hold it until
 *      the rest of the form is valid.
 *
 * NOTE: This component does NOT POST the verification itself — that's the
 * parent's job. We intentionally separate the upload (storage layer) from
 * the verification record (domain layer) so the same uploader can be reused
 * for identity docs later without changing the API.
 */
export function DegreeCertUploader({
  onUploaded,
  buttonLabel = (
    <span className="inline-flex items-center gap-2">
      <Upload className="h-4 w-4" /> Upload degree certificate
    </span>
  ),
  maxSizeBytes = 10 * 1024 * 1024, // 10 MB
}: DegreeCertUploaderProps) {
  const [uploaded, setUploaded] = useState<UploadedFile | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function getUploadParameters(
    file: import("@uppy/core").UppyFile<
      Record<string, unknown>,
      Record<string, unknown>
    >,
  ) {
    setWorking(true);
    setError(null);
    try {
      const r = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: file.name ?? "file",
          size: file.size ?? 0,
          contentType: file.type ?? "application/octet-stream",
        }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        const msg = j.error ?? "Couldn't get an upload URL";
        setError(msg);
        throw new Error(msg);
      }
      const data = (await r.json()) as {
        uploadURL: string;
        objectPath: string;
      };
      // Stash the resolved objectPath on the file's metadata so we can read it
      // out of the result event below — Uppy lets each file carry arbitrary
      // metadata through the lifecycle.
      file.meta = { ...file.meta, objectPath: data.objectPath };
      return {
        method: "PUT" as const,
        url: data.uploadURL,
      };
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="space-y-3">
      <ObjectUploader
        maxNumberOfFiles={1}
        maxFileSize={maxSizeBytes}
        onGetUploadParameters={getUploadParameters}
        onComplete={(result) => {
          const file = result.successful?.[0];
          if (!file) return;
          const objectPath = file.meta?.objectPath as string | undefined;
          if (!objectPath) return;
          const next = { objectPath, fileName: file.name ?? "certificate" };
          setUploaded(next);
          onUploaded(next);
        }}
        buttonClassName="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
      >
        {working ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Preparing upload…
          </span>
        ) : (
          buttonLabel
        )}
      </ObjectUploader>

      {uploaded && (
        <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 rounded-md px-3 py-2">
          <FileCheck2 className="h-4 w-4 shrink-0" />
          <span className="truncate">
            <strong>{uploaded.fileName}</strong> uploaded — admin will review.
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto h-7 px-2 text-xs"
            onClick={() => setUploaded(null)}
          >
            Replace
          </Button>
        </div>
      )}
      {error && (
        <div className="text-sm text-destructive border border-destructive/40 bg-destructive/5 rounded-md px-3 py-2">
          {error}
        </div>
      )}
    </div>
  );
}
