import { Download } from 'lucide-react';
import type { AppView } from '../types/ontology';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onDownloadJson: () => void;
  canDownload: boolean;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: '개요' },
  { id: 'graph', label: '지식그래프' },
  { id: 'queries', label: '질의 분석' },
  { id: 'comparison', label: '작품 비교' },
  { id: 'data', label: '데이터 표' },
];

export function Header({ activeView, onNavigate, onDownloadJson, canDownload }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[var(--color-paper)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="cursor-pointer font-serif text-lg font-semibold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75"
        >
          대학로 뮤지컬 아카이브
        </button>

        <nav aria-label="주요 메뉴" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative cursor-pointer py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[var(--color-ink)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-[1.5px] bg-[var(--color-show)]" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onDownloadJson}
          disabled={!canDownload}
          className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[var(--color-ink)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#2F2D29] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>원본 JSON</span>
        </button>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="모바일 메뉴"
        className="flex items-center gap-1 overflow-x-auto border-t border-[var(--color-line)] px-4 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
