import React, { useState } from 'react';
import { Building2, CheckCircle2, Globe, ShieldCheck } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { CURRENT_SEASON } from '../../utils/football';

export const FederationSettingsModule: React.FC = () => {
  const { state, saveEntity, t } = useMocambola();
  const fmf =
    state.entities.find((e) => e.id === 'ent-fmf') ||
    state.entities.find((e) => e.level === 'global') ||
    state.entities[0];

  const [name, setName] = useState(fmf?.name || 'Federação Moçambicana de Futebol');
  const [shortName, setShortName] = useState(fmf?.shortName || 'FMF');
  const [president, setPresident] = useState(fmf?.president || 'Feizal Sidat');
  const [email, setEmail] = useState(fmf?.email || 'secretaria@fmf.co.mz');
  const [province, setProvince] = useState(fmf?.province || 'Nacional');
  const [subTab, setSubTab] = useState<'dados' | 'parametros'>('dados');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-[#F7F7F7] border border-[#D1D5DB] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
          <img
            src="/assets/aistudio/image_61384d49.png"
            alt="Federação Moçambicana de Futebol (FMF)"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        <div>
          <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('fedSettings.title')}</h1>
          <p className="text-xs text-[#475569]">
            {t('fedSettings.subtitle')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('dados')}
          className={`px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
            subTab === 'dados'
              ? 'bg-[#0B6633] border-[#0B6633] text-white'
              : 'bg-white border-[#D1D5DB] text-[#111318]'
          }`}
        >
          {t('fedSettings.tabData')}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('parametros')}
          className={`px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
            subTab === 'parametros'
              ? 'bg-[#0B6633] border-[#0B6633] text-white'
              : 'bg-white border-[#D1D5DB] text-[#111318]'
          }`}
        >
          {t('fedSettings.tabParams')}
        </button>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0B6633]" />
          <span>{savedMsg}</span>
        </div>
      )}

      {subTab === 'dados' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!fmf) return;
            saveEntity({
              ...fmf,
              name: name.trim(),
              shortName: shortName.trim(),
              president: president.trim(),
              email: email.trim(),
              province: province.trim(),
            });
            setSavedMsg(t('fedSettings.saved'));
            window.setTimeout(() => setSavedMsg(null), 3500);
          }}
          className="bg-white border border-[#E4E6EB] rounded-md p-5 space-y-4 text-xs"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-[#F1F5F9]">
            <div className="w-10 h-10 rounded bg-[#022C16] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-sm text-[#111318]">{name}</p>
              <p className="text-[11px] text-[#5A6270]">{shortName} · {t('fedSettings.nationalEntity')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-[#374151] block mb-1">{t('fedSettings.officialName')}</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#374151] block mb-1">{t('fedSettings.acronym')}</span>
              <input
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#374151] block mb-1">{t('fedSettings.president')}</span>
              <input
                required
                value={president}
                onChange={(e) => setPresident(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#374151] block mb-1">{t('fedSettings.email')}</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#374151] block mb-1">{t('fedSettings.jurisdiction')}</span>
              <input
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full border border-[#D1D5DB] rounded px-3 py-2"
              />
            </label>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded bg-[#0B6633] hover:bg-[#085229] text-white font-semibold cursor-pointer"
          >
            {t('fedSettings.saveBtn')}
          </button>
        </form>
      )}

      {subTab === 'parametros' && (
        <div className="bg-white border border-[#E4E6EB] rounded-md p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded bg-[#ECFDF5] border border-[#0B6633]/20">
            <p className="text-[#065F46] font-semibold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" /> {t('fedSettings.officialSeason')}
            </p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] mt-1 tabular-nums">{CURRENT_SEASON}</p>
          </div>
          <div className="p-3.5 rounded bg-[#ECFDF5] border border-[#0B6633]/20">
            <p className="text-[#065F46] font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> {t('fedSettings.managedComps')}
            </p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] mt-1 tabular-nums">
              {state.competitions.length} {t('fedSettings.leaguesCups')}
            </p>
          </div>
          <div className="p-3.5 rounded bg-[#ECFDF5] border border-[#0B6633]/20">
            <p className="text-[#065F46] font-semibold">{t('fedSettings.cafSlots')}</p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] mt-1 tabular-nums">{t('fedSettings.cafSlotsValue')}</p>
          </div>
        </div>
      )}
    </div>
  );
};
