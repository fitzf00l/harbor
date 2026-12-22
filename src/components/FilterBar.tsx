'use client';

import React, { useEffect, useRef } from 'react';
import { Search, X, LayoutGrid, List, ArrowUpDown, Blocks, Pencil, Check } from 'lucide-react';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  categories: { name: string; count: number }[];
  statusFilter: 'all' | 'running' | 'stopped';
  onStatusFilterChange: (status: 'all' | 'running' | 'stopped') => void;
  viewMode: 'minimal' | 'grid' | 'table';
  onViewModeChange: (mode: 'minimal' | 'grid' | 'table') => void;
  editing: boolean;
  onToggleEdit: () => void;
  sortBy: 'name' | 'status' | 'memory' | 'cpu' | 'category';
  onSortByChange: (sort: 'name' | 'status' | 'memory' | 'cpu' | 'category') => void;
  totalFiltered: number;
  totalContainers: number;
}

export function FilterBar({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  categories,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  editing,
  onToggleEdit,
  sortBy,
  onSortByChange,
  totalFiltered,
  totalContainers,
}: FilterBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcut '/' to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      const typing = active instanceof HTMLElement && (
        active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable
      );
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        searchInputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="space-y-3.5 my-6">
      {/* Top Search & Display Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search containers, ports, images... (Press '/' to focus)"
            className="w-full pl-10 pr-12 py-2 text-sm bg-slate-900/80 hover:bg-slate-900 text-slate-200 placeholder-slate-500 rounded-xl border border-slate-800 focus:border-cyan-500/60 focus:ring-2 focus:ring-cyan-500/20 focus:outline-none transition-all shadow-inner"
          />
          {searchQuery ? (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-500 hover:text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-medium rounded border border-slate-700 bg-slate-800 text-slate-400 select-none">
              /
            </span>
          )}
        </div>

        {/* Secondary Controls: Status Filter, Sorting, View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Segmented Buttons */}
          <div className="flex items-center rounded-xl bg-slate-900/80 border border-slate-800 p-1 text-xs">
            <button
              onClick={() => onStatusFilterChange('all')}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${
                statusFilter === 'all'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => onStatusFilterChange('running')}
              className={`px-3 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all ${
                statusFilter === 'running'
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-emerald-400'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Running
            </button>
            <button
              onClick={() => onStatusFilterChange('stopped')}
              className={`px-3 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all ${
                statusFilter === 'stopped'
                  ? 'bg-red-950/80 text-red-300 border border-red-500/30'
                  : 'text-slate-400 hover:text-red-400'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
              Stopped
            </button>
          </div>

          {viewMode === 'minimal' && (
            <button
              type="button"
              onClick={onToggleEdit}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                editing
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                  : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:text-cyan-200 hover:border-cyan-500/40'
              }`}
            >
              {editing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              <span>{editing ? 'Done' : 'Edit layout'}</span>
            </button>
          )}

          {/* Sort Selector */}
          {viewMode !== 'minimal' && (
          <div className="flex items-center gap-1.5 bg-slate-900/80 border border-slate-800 rounded-xl px-2.5 py-1 text-xs text-slate-300">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as any)}
              className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer py-1"
            >
              <option value="name" className="bg-slate-900 text-slate-200">Sort: Name</option>
              <option value="status" className="bg-slate-900 text-slate-200">Sort: Status</option>
              <option value="memory" className="bg-slate-900 text-slate-200">Sort: Memory</option>
              <option value="cpu" className="bg-slate-900 text-slate-200">Sort: CPU Usage</option>
              <option value="category" className="bg-slate-900 text-slate-200">Sort: Category</option>
            </select>
          </div>
          )}

          {/* Grid vs Table Toggle */}
          <div className="flex items-center rounded-xl bg-slate-900/80 border border-slate-800 p-1 text-xs">
            <button
              onClick={() => onViewModeChange('minimal')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'minimal' ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Icons"
            >
              <Blocks className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('grid')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'grid' ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Grid Cards View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('table')}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'table' ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Compact Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 scrollbar-thin">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.name;
          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(cat.name)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-2 ${
                isSelected
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm shadow-cyan-500/10'
                  : 'bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-800/80'
              }`}
            >
              <span>{cat.name}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isSelected ? 'bg-cyan-500/30 text-cyan-200' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}

        <div className="ml-auto text-xs text-slate-500 hidden sm:block whitespace-nowrap pl-2">
          Showing <strong className="text-slate-300">{totalFiltered}</strong> of {totalContainers}
        </div>
      </div>
    </div>
  );
}
