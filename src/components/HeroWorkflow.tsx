import { Mic, PlayCircle, Instagram, ArrowUpRight } from 'lucide-react';
import type { AppTabId } from '../App';
import type { SandboxMode } from './InteractiveScribeSandbox';

interface HeroWorkflowProps {
  onNavigateSection: (tab: AppTabId, sectionId?: string) => void;
  onOpenSandbox?: (mode: SandboxMode) => void;
}

export function HeroWorkflow({ onNavigateSection, onOpenSandbox }: HeroWorkflowProps) {
  return (
    <section
      id="section-home"
      aria-labelledby="hero-heading"
      className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 pb-8 pt-6 sm:px-8"
    >
      <div className="grid items-center gap-8 rounded-3xl border border-border-subtle bg-surface-panel p-5 shadow-xl sm:p-8 lg:grid-cols-[1fr_1.05fr] lg:gap-10 lg:p-10">
        <div>
          <p className="mb-3 text-sm font-semibold text-clinical-teal">AIMS · AI Medical Scribe</p>
          <h1
            id="hero-heading"
            className="text-balance text-4xl font-bold leading-tight tracking-tight text-text-primary sm:text-5xl"
          >
            Focus on the patient in front of you.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-text-secondary">
            Before the visit, patients can speak or type their symptoms, recent tests, and family history. Your front desk gets a summary. During the visit, AIMS drafts the note for you to review and sign.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (onOpenSandbox) {
                  onOpenSandbox('scribe');
                } else {
                  onNavigateSection('platform', 'section-sandbox');
                }
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clinical-teal px-4 py-2.5 font-semibold text-on-primary shadow-sm hover:opacity-90 cursor-pointer"
            >
              <Mic size={18} aria-hidden="true" />
              <span>Try a sample visit</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenSandbox) {
                  onOpenSandbox('video');
                } else {
                  onNavigateSection('platform', 'section-sandbox');
                }
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface-canvas px-4 py-2.5 font-semibold text-text-primary hover:border-clinical-teal cursor-pointer"
            >
              <PlayCircle size={18} className="text-clinical-teal" aria-hidden="true" />
              <span>Watch the walkthrough</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSection('platform', 'section-contact')}
              className="min-h-11 px-2 font-semibold text-clinical-teal underline underline-offset-4 cursor-pointer"
            >
              Request a live demo
            </button>
          </div>

          <a href="https://www.instagram.com/aiscribers/" target="_blank" rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-clinical-teal hover:underline underline-offset-4">
            <Instagram size={18} aria-hidden="true" /> Follow @aiscribers on Instagram <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
        <figure className="relative min-w-0 overflow-hidden rounded-2xl bg-[#16283d] text-white">
          <img src="/images/consultation-recording.webp"
            alt="A phone recording a sample consultation between a clinician and a patient"
            width={1200} height={900} fetchPriority="high" className="h-auto w-full" />
          <figcaption className="flex items-center gap-2 px-4 py-3 text-sm">
            <Mic size={17} aria-hidden="true" /> Sample visit · From conversation to draft note
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
