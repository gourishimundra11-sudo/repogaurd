import React, { useRef, useState } from 'react';
import { ArrowUp, FileArchive, Loader2, Paperclip, Plus, X } from 'lucide-react';
import BrandMark from './BrandMark';
import { formatBytes } from '../utils/format';

interface AnalysisComposerProps {
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
  onAnalyzeGithub: (url: string) => void;
  onAnalyzeZip: (file: File) => void;
}

export default function AnalysisComposer({
  isLoading,
  error,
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

        <p className="text-sm text-zinc-400 text-center mb-7">
          Scan repositories, detect vulnerabilities, and secure code.
        </p>

        {/* Slim Single-Row Chatbox */}
        <form onSubmit={handleSubmit} className="w-full">
          <div
            className={`w-full h-[54px] rounded-full bg-[#171719] border pl-3 pr-2 flex items-center gap-2 transition-colors ${
              isDragging
                ? 'border-white/40 bg-[#1D1D21]'
                : 'border-white/[0.12] focus-within:border-white/[0.24]'
            }`}
          >
            <button
              type="button"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Add ZIP file"
              title="Add ZIP file"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0 flex items-center">
              {selectedFile ? (
                <div className="inline-flex items-center gap-2 max-w-full px-3 py-1 rounded-full bg-white/[0.08] border border-white/[0.1]">
                  <FileArchive className="w-3.5 h-3.5 text-zinc-200 shrink-0" aria-hidden="true" />
                  <span className="text-xs text-zinc-100 truncate">{selectedFile.name}</span>
                  <span className="text-[11px] text-zinc-400 font-mono tabular-nums shrink-0 hidden sm:inline">
                    {formatBytes(selectedFile.size)}
                  </span>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      setSelectedFile(null);
                      onClearError();
                    }}
                    aria-label="Remove attached ZIP"
                    className="p-0.5 text-zinc-400 hover:text-white rounded-full hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <label htmlFor="repogaurd-url-input" className="sr-only">
                    Paste GitHub URL or upload ZIP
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
                    placeholder="Paste GitHub URL or upload ZIP"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isLoading}
                    className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                </>
              )}
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-zinc-200 hover:text-white hover:bg-white/[0.06] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Paperclip className="w-4 h-4 text-zinc-300" aria-hidden="true" />
              <span>Upload ZIP</span>
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Scan repository"
              title="Scan repository"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white text-black hover:bg-zinc-200 disabled:bg-[#2A2A2D] disabled:text-zinc-500 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-center text-xs text-red-400 px-2">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
