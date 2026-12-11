import React, { useRef, useState } from 'react';
import { ArrowRight, FileArchive, Loader2, Paperclip, Upload, X } from 'lucide-react';
import BrandMark from './BrandMark';
import { formatBytes } from '../utils/format';

interface AnalysisComposerProps {
  isLoading: boolean;
  error: string | null;
  preferJsonOutput: boolean;
  onToggleJsonOutput: () => void;
  onClearError: () => void;
  onAnalyzeGithub: (url: string) => void;
  onAnalyzeZip: (file: File) => void;
}

export default function AnalysisComposer({
  isLoading,
  error,
  preferJsonOutput,
  onToggleJsonOutput,
  onClearError,
  onAnalyzeGithub,
  onAnalyzeZip,
}: AnalysisComposerProps) {
  const [repoUrl, setRepoUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFilePicked = (file: File | null) => {
    if (!file) return;
    onClearError();
    setSelectedFile(file);
    setRepoUrl('');
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleFilePicked(file);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading) return;

    const trimmed = repoUrl.trim();
    if (trimmed) {
      onAnalyzeGithub(trimmed);
      return;
    }

    if (selectedFile) {
      onAnalyzeZip(selectedFile);
    }
  };

  const canSubmit = !isLoading && (selectedFile !== null || repoUrl.trim().length > 0);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className="min-h-[calc(100vh-3.5rem)] w-full flex flex-col items-center justify-center px-4 sm:px-6 pb-16"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed,application/octet-stream"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          e.target.value = '';
          handleFilePicked(picked);
        }}
      />

      <div className="w-full max-w-[660px] flex flex-col items-center">
        {/* Centered Shield Emblem + repogaurd Wordmark */}
        <div className="flex items-center gap-3 text-white mb-3 select-none">
          <BrandMark className="w-9 h-9 text-white shrink-0" />
          <h1 className="font-display text-3xl sm:text-[34px] font-semibold tracking-tight text-white">
            repogaurd
          </h1>
        </div>

        <p className="text-sm text-zinc-400 text-center mb-5">
          Scan repositories, detect vulnerabilities, and secure code.
        </p>

        {/* Quick Mode Buttons: JSON & ZIP Upload */}
        <div className="flex items-center gap-2.5 mb-6">
          <button
            type="button"
            onClick={onToggleJsonOutput}
            aria-pressed={preferJsonOutput}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              preferJsonOutput
                ? 'bg-white text-black border-white'
                : 'bg-[#111113] text-zinc-300 border-white/[0.12] hover:border-white/[0.25] hover:text-white'
            }`}
          >
            JSON
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              selectedFile
                ? 'bg-white/[0.12] text-white border-white/[0.28]'
                : 'bg-[#111113] text-zinc-300 border-white/[0.12] hover:border-white/[0.25] hover:text-white'
            }`}
          >
            ZIP Upload
          </button>
        </div>

        {/* Central Dark Composer Box */}
        <form onSubmit={handleSubmit} className="w-full">
          <div
            className={`w-full rounded-2xl bg-[#141416] border transition-colors overflow-hidden ${
              isDragging
                ? 'border-white/40 bg-[#1A1A1E]'
                : 'border-white/[0.1] focus-within:border-white/[0.22]'
            }`}
          >
            {/* Top Input Area */}
            <div className="px-4 pt-4 pb-6 min-h-[76px] flex items-start">
              {selectedFile ? (
                <div className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-black/50 border border-white/[0.08]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileArchive className="w-4 h-4 text-zinc-200 shrink-0" aria-hidden="true" />
                    <span className="text-sm text-zinc-100 truncate">{selectedFile.name}</span>
                    <span className="text-xs text-zinc-500 font-mono tabular-nums shrink-0">
                      {formatBytes(selectedFile.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      setSelectedFile(null);
                      onClearError();
                    }}
                    aria-label="Remove attached ZIP"
                    className="p-1 text-zinc-400 hover:text-white rounded-md hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="w-full">
                  <label htmlFor="repogaurd-url-input" className="sr-only">
                    Enter GitHub repository URL
                  </label>
                  <input
                    ref={inputRef}
                    id="repogaurd-url-input"
                    type="text"
                    value={repoUrl}
                    onChange={(e) => {
                      setRepoUrl(e.target.value);
                      if (selectedFile) setSelectedFile(null);
                      if (error) onClearError();
                    }}
                    placeholder="Enter GitHub repository URL..."
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isLoading}
                    className="w-full bg-transparent text-sm sm:text-[15px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Bottom Controls Row Inside Box */}
            <div className="flex items-center justify-between gap-3 px-4 pb-3.5 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-[#1B1B1E] hover:bg-[#242428] border border-white/[0.1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                  <span>Upload ZIP</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach ZIP archive"
                  title="Attach ZIP archive"
                  className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.07] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Scanning...</span>
                  </>
                ) : (
                  <>
                    <span>Scan Repo</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-center text-xs text-red-400 px-2">
              {error}
            </p>
          )}
        </form>

        {/* Helper Footer Text */}
        <p className="mt-6 text-xs text-zinc-500 text-center">
          Paste a repository URL or upload a ZIP file to start scanning.
        </p>
      </div>
    </div>
  );
}
