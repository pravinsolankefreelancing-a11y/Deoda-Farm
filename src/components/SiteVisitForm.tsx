import { useEffect, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { MergedPlot } from '../types';

interface SiteVisitFormProps {
  preselectedPlot: MergedPlot | null;
}

export function SiteVisitForm({ preselectedPlot }: SiteVisitFormProps) {
  const { lang, plots, submitInquiry } = useApp();
  const t = getT(lang);

  const selectablePlots = plots.filter((p) => p.status !== 'sold');

  const [selectedPlotId, setSelectedPlotId] = useState<string>(
    preselectedPlot && preselectedPlot.status !== 'sold' ? preselectedPlot.id : ''
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [visitors, setVisitors] = useState('2');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (preselectedPlot?.id) {
      setSelectedPlotId(preselectedPlot.status !== 'sold' ? preselectedPlot.id : '');
      setSubmitted(false);
    }
  }, [preselectedPlot?.id, preselectedPlot?.status]);

  useEffect(() => {
    if (!selectedPlotId) return;
    const match = plots.find((p) => p.id === selectedPlotId);
    if (match && match.status === 'sold') {
      setSelectedPlotId('');
    }
  }, [plots, selectedPlotId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const digits = trimmedPhone.replace(/[^\d]/g, '');
    if (
      trimmedName.length < 2 ||
      !/^\+?[\d\s\-()]{7,20}$/.test(trimmedPhone) ||
      digits.length < 8 ||
      digits.length > 15
    ) {
      setError(t.plotModal.formError);
      return;
    }

    const picked = selectablePlots.find((p) => p.id === selectedPlotId);
    if (selectedPlotId && !picked) {
      setSelectedPlotId('');
      setError(t.plotModal.soldInquiryBlocked);
      return;
    }

    const visitorNote = visitors ? `Visitors: ${visitors}` : '';
    const trimmedMsg = message.trim();
    const combinedMessage = [visitorNote, trimmedMsg].filter(Boolean).join(' | ');

    setSubmitting(true);
    try {
      await submitInquiry({
        plotId: picked ? picked.id : 'general-site-visit',
        plotNumber: picked ? picked.plotNumber : 'General',
        name: trimmedName,
        phone: trimmedPhone,
        preferredDate: preferredDate || undefined,
        message: combinedMessage || undefined,
        website: website || undefined,
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setPreferredDate('');
      setVisitors('2');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.plotModal.formError);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border border-[#1F7A4D]/40 bg-white p-6 sm:p-8 flex flex-col items-start justify-center gap-3 min-h-[260px]">
        <div className="w-11 h-11 rounded-full bg-[#1F7A4D]/12 flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6 text-[#1F7A4D]" />
        </div>
        <h3 className="font-display text-2xl font-normal text-[#172B25]">{t.visitForm.successTitle}</h3>
        <p className="text-sm text-[#333B35] leading-relaxed">{t.plotModal.formSuccess}</p>
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-2 px-5 h-11 rounded-lg border border-[#172B25] hover:bg-[#EBE5D9] text-xs font-semibold text-[#172B25] cursor-pointer transition-colors"
        >
          {t.visitForm.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#DDD5C7] bg-white p-5 sm:p-8 space-y-5"
      noValidate
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
          <span className="h-[1px] w-6 bg-[#C4A46B]" aria-hidden="true" />
          <span>{t.visitForm.kicker}</span>
        </div>
        <h3 className="font-display text-2xl sm:text-3xl font-normal text-[#172B25] leading-tight">
          {t.visitForm.title}
        </h3>
        <p className="text-xs sm:text-sm text-[#61655F] leading-relaxed">{t.visitForm.subtitle}</p>
      </div>

      {/* Honeypot anti-spam field hidden from humans */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="visit-name" className="text-xs font-semibold text-[#333B35] block">
            {t.plotModal.formName} *
          </label>
          <input
            id="visit-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.visitForm.namePlaceholder}
            required
            className="w-full h-11 px-3.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] placeholder:text-[#85877F]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="visit-phone" className="text-xs font-semibold text-[#333B35] block">
            {t.plotModal.formPhone} *
          </label>
          <input
            id="visit-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            required
            className="w-full h-11 px-3.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] placeholder:text-[#85877F] font-mono-num"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="visit-plot" className="text-xs font-semibold text-[#333B35] block">
            {t.visitForm.plotOptional}
          </label>
          <select
            id="visit-plot"
            value={selectedPlotId}
            onChange={(e) => setSelectedPlotId(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] cursor-pointer"
          >
            <option value="">{t.visitForm.anyPlot}</option>
            {selectablePlots.map((p) => (
              <option key={p.id} value={p.id}>
                {t.plotModal.plotLabel} {p.plotNumber} · {p.areaSqm.toFixed(0)} m² ({t.status[p.status]})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="visit-date" className="text-xs font-semibold text-[#333B35] block">
            {t.plotModal.formDate}
          </label>
          <input
            id="visit-date"
            type="date"
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] font-mono-num"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="visit-visitors" className="text-xs font-semibold text-[#333B35] block">
            {t.visitForm.visitorsLabel}
          </label>
          <select
            id="visit-visitors"
            value={visitors}
            onChange={(e) => setVisitors(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] font-mono-num cursor-pointer"
          >
            {['1', '2', '3', '4', '5', '6+'].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="visit-msg" className="text-xs font-semibold text-[#333B35] block">
          {t.plotModal.formMessage}
        </label>
        <textarea
          id="visit-msg"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t.visitForm.msgPlaceholder}
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] placeholder:text-[#85877F] resize-none"
        />
      </div>

      {error && (
        <p className="text-xs font-medium text-[#C0392B]" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-6 h-12 rounded-lg bg-[#172B25] hover:bg-[#254638] disabled:opacity-60 text-[#F5F3ED] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
      >
        <Send className="w-4 h-4 text-[#C4A46B]" />
        <span>{submitting ? t.plotModal.formSubmitting : t.visitForm.submitBtn}</span>
      </button>
    </form>
  );
}
