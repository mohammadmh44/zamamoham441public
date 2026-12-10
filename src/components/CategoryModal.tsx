import React, {useEffect, useState} from 'react';
import {Trash2, X} from 'lucide-react';
import type {CategoryItem, TaskColorId} from '../types/timeline';
import {COLOR_PALETTE_LIST} from '../utils/colors';

interface CategoryModalProps {
  isOpen: boolean;
  editingCategory: CategoryItem | null;
  canDelete: boolean;
  onClose: () => void;
  onSave: (data: Omit<CategoryItem, 'id'>, existingId?: string) => void;
  onDelete: (categoryId: string) => void;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  editingCategory,
  canDelete,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState<TaskColorId>('emerald');
  const [trackByDefault, setTrackByDefault] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingCategory) {
      setName(editingCategory.name);
      setColor(editingCategory.color);
      setTrackByDefault(editingCategory.trackByDefault);
    } else {
      setName('');
      setColor('emerald');
      setTrackByDefault(false);
    }
    setError('');
  }, [isOpen, editingCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('لطفاً نام دسته‌بندی را وارد کنید.');
      return;
    }
    onSave({name: trimmed, color, trackByDefault}, editingCategory?.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2D2E30] dark:bg-[#1E1F20]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="category-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
            {editingCategory ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#2D2E30] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="cat-name-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              نام دسته
            </label>
            <input
              id="cat-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: مطالعه زبان، پروژه، مطالعه..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">رنگ پیش‌فرض</span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE_LIST.map((c) => {
                const selected = color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    aria-label={`رنگ ${c.labelFa}`}
                    className={`h-6 w-6 rounded-full ${c.dotClass} transition-transform ${
                      selected ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#1E1F20]' : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-700 dark:border-[#2D2E30] dark:text-slate-300">
            <input
              type="checkbox"
              checked={trackByDefault}
              onChange={(e) => setTrackByDefault(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white">
                محاسبه خودکار تسک‌های جدید این دسته در گزارش
              </strong>
              <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                اگر فعال باشد، تسک‌های جدید این دسته به صورت خودکار وارد گزارش ساعات می‌شوند.
              </span>
            </span>
          </label>

          <div className="mt-1 flex items-center justify-between gap-2">
            {editingCategory && canDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingCategory.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
                <span>حذف دسته</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#2D2E30]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-[#8AB4F8] dark:text-slate-950"
              >
                ذخیره
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
