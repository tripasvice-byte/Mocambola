import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import {
  Referee,
  Stadium,
} from '../../types';
import { canEditCompetition, getLeagueMeta, isInternationalMatch, PROVINCES } from '../../utils/football';
import { DisciplineWorkspace } from './DisciplineWorkspace';
import { MediaContentEditor } from './MediaContentEditor';
import { NewsContentEditor } from './NewsContentEditor';

/* 9. ARBITRAGEM */
export const RefereesAdminModule: React.FC = () => {
  const { state, activeUser, saveReferee, deleteReferee, saveMatch, getClub, getCompetition, t, tDate } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const canManageRefs = canEditCompetition(activeUser.role);
  const [form, setForm] = useState<Omit<Referee, 'id'>>({
    name: '',
    category: 'Nacional',
    province: scoped.province || 'Maputo Cidade',
    matchesOfficiated: 0,
    status: 'ativo',
    phone: '+258 84 ',
  });

  useEffect(() => {
    if (scoped.province && scoped.province !== 'Nacional') {
      setForm((prev) => ({ ...prev, province: scoped.province! }));
    }
  }, [scoped.province]);

  const upcoming = scoped.matches
    .filter((m) => m.status === 'agendado' && !isInternationalMatch(m, getCompetition, getClub))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display font-extrabold text-2xl">{t('admin.refereesTitle')}</h1>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
            {leagueMeta.label}
          </span>
        </div>
        <p className="text-xs text-[#5A6270]">{t('admin.refereesDesc')}</p>
      </div>

      {canManageRefs && (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return;
          saveReferee(form);
          setForm({ ...form, name: '' });
        }}
        className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs items-end"
      >
        <label className="sm:col-span-2 block">
          <span className="font-semibold block mb-1">{t('admin.refereeName')}</span>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
        </label>
        <label className="block">
          <span className="font-semibold block mb-1">{t('common.category')}</span>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Referee['category'] })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
            <option value="FIFA">FIFA</option>
            <option value="Nacional">Nacional</option>
            <option value="Provincial">Provincial</option>
            <option value="Distrital">Distrital</option>
          </select>
        </label>
        <label className="block">
          <span className="font-semibold block mb-1">{t('common.province')}</span>
          <select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
            {PROVINCES.filter((p) => p !== 'Nacional').map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <button type="submit" className="px-3.5 py-2 bg-[#FF4B44] text-white font-semibold rounded">{t('admin.register')}</button>
      </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-[#E4E6EB] rounded-[3px] bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E4E6EB] font-display font-bold text-sm">{t('admin.refereeRoster')}</div>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-[#F1F3F5]">
              {state.referees.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 font-semibold">{r.name}</td>
                  <td className="py-2.5 px-2 text-[#FF4B44] font-semibold">{r.category}</td>
                  <td className="py-2.5 px-2 text-[#5A6270]">{r.province}</td>
                  <td className="py-2.5 px-3 text-right">
                    {canManageRefs && (
                      <button onClick={() => deleteReferee(r.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border border-[#E4E6EB] rounded-[3px] bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E4E6EB] font-display font-bold text-sm">{t('admin.upcomingAppointments')}</div>
          <ul className="divide-y divide-[#F1F3F5] text-xs">
            {upcoming.length === 0 ? (
              <li className="px-3.5 py-6 text-center text-[#5A6270]">Nenhum jogo agendado nesta liga.</li>
            ) : (
              upcoming.map((m) => (
                <li key={m.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{getClub(m.homeClubId)?.shortName} vs {getClub(m.awayClubId)?.shortName}</p>
                    <p className="text-[11px] text-[#5A6270]">{tDate(m.date)} · {m.time}</p>
                  </div>
                  {canManageRefs ? (
                    <select
                      value={m.refereeId || ''}
                      onChange={(e) => saveMatch({ ...m, refereeId: e.target.value || undefined })}
                      className="border border-[#D1D5DB] rounded px-2 py-1 bg-white text-[11px]"
                    >
                      <option value="">{t('matchesAdmin.noReferee')}</option>
                      {state.referees.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#111318] bg-[#F8F9FA] px-2 py-1 rounded border border-[#E4E6EB]">
                      {state.referees.find((r) => r.id === m.refereeId)?.name || t('matchesAdmin.noReferee')}
                    </span>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
};

/* 10. DISCIPLINA */
export const DisciplineAdminModule: React.FC = () => <DisciplineWorkspace />;

/* 11. ESTÁDIOS */
export const StadiumsAdminModule: React.FC = () => {
  const { saveStadium, deleteStadium, t, tStatus } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [form, setForm] = useState<Omit<Stadium, 'id'>>({
    name: '',
    city: '',
    province: scoped.province || 'Maputo Cidade',
    capacity: 5000,
    surface: 'Relva Natural',
    lighting: true,
    status: 'operacional',
  });

  useEffect(() => {
    if (scoped.province && scoped.province !== 'Nacional') {
      setForm((prev) => ({ ...prev, province: scoped.province! }));
    }
  }, [scoped.province]);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display font-extrabold text-2xl">{t('admin.stadiumsTitle')}</h1>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
            {leagueMeta.label}
          </span>
        </div>
        <p className="text-xs text-[#5A6270]">{t('admin.stadiumsDesc')}</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return;
          saveStadium(form);
          setForm({ ...form, name: '', city: '' });
        }}
        className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
      >
        <input required placeholder={t('admin.stadiumName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="sm:col-span-2 border border-[#D1D5DB] rounded px-2.5 py-2" />
        <input required placeholder={t('common.city')} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="border border-[#D1D5DB] rounded px-2.5 py-2" />
        <select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="border border-[#D1D5DB] rounded px-2 py-2 bg-white">
          {PROVINCES.filter((p) => p !== 'Nacional').map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <input type="number" placeholder={t('admin.capacity')} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="border border-[#D1D5DB] rounded px-2.5 py-2" />
        <button type="submit" className="px-3.5 py-2 bg-[#FF4B44] text-white font-semibold rounded">{t('common.add')}</button>
      </form>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">{t('matches.stadium')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.location')}</th>
              <th className="py-2.5 px-2 text-right">{t('admin.capacity')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.surface')}</th>
              <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
              <th className="py-2.5 px-3 text-right">{t('common.delete')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {scoped.stadiums.map((s) => (
              <tr key={s.id}>
                <td className="py-2.5 px-3 font-semibold">{s.name}</td>
                <td className="py-2.5 px-2 text-[#5A6270]">{s.country ? `${s.country} · ${s.city}` : `${s.city}, ${s.province}`}</td>
                <td className="py-2.5 px-2 text-right tabular-nums">{s.capacity.toLocaleString('pt-PT')}</td>
                <td className="py-2.5 px-2">{s.surface}</td>
                <td className="py-2.5 px-2 text-center font-semibold">{tStatus(s.status)}</td>
                <td className="py-2.5 px-3 text-right">
                  <button onClick={() => deleteStadium(s.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* 12. NOTÍCIAS / EDITOR DE CONTEÚDOS (FLUXO EDITORIAL POR PERFIL) */
export const NewsAdminModule: React.FC = () => <NewsContentEditor />;

/* 13. MULTIMÉDIA (FOTOS, VÍDEOS, GALERIAS E DESTAQUES) */
export const MediaAdminModule: React.FC = () => <MediaContentEditor />;
