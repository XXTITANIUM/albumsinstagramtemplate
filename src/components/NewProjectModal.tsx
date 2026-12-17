import { FilePlus2, LayoutTemplate, Sparkles } from 'lucide-react';
import { Modal } from './ui/Modal';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onStartBlank: () => void;
  onLoadDemo: () => void;
}

/** Confirmation dialog for starting a blank project or restoring the bundled demo deck. */
export function NewProjectModal({ open, onClose, onStartBlank, onLoadDemo }: NewProjectModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Start a new project"
      subtitle="This replaces the workspace currently autosaved on this device. Save it as JSON first if you want to keep a copy."
      icon={<FilePlus2 size={19} />}
      widthClass="max-w-[620px]"
      footer={
        <button type="button" className="btn btn-subtle btn-lg" onClick={onClose}>
          Cancel
        </button>
      }
    >
      <div role="group" aria-label="New project options" className="grid gap-3 p-6 sm:grid-cols-2">
        <button
          type="button"
          aria-label="Start blank project"
          onClick={onStartBlank}
          className="group flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/60 hover:bg-accent/[0.07]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-accent/[0.12] text-accent transition group-hover:bg-accent/20">
            <LayoutTemplate size={18} />
          </span>
          <span className="mt-3.5 text-[13.5px] font-semibold tracking-[-0.01em] text-slate-100">
            Blank project
          </span>
          <span className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            One Cover / Title slide ready to edit. Keeps your current year, brand name and accent
            color.
          </span>
        </button>

        <button
          type="button"
          aria-label="Load demo project"
          onClick={onLoadDemo}
          className="group flex flex-col rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/60 hover:bg-accent/[0.07]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-slate-300 transition group-hover:bg-accent/20 group-hover:text-accent">
            <Sparkles size={18} />
          </span>
          <span className="mt-3.5 text-[13.5px] font-semibold tracking-[-0.01em] text-slate-100">
            Demo carousel
          </span>
          <span className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            Restores the six-slide sample project with every template, bundled artwork and default
            settings.
          </span>
        </button>
      </div>
    </Modal>
  );
}
