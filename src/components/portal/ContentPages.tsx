import React, { useMemo, useState } from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { CompetitionCategory, MediaItem, NewsArticle, NewsCategory } from '../../types';
import { CATEGORY_LABELS } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';
import { EditorialVisual } from '../shared/EditorialVisual';
import { BrandMark } from '../shared/BrandMark';
import {
  getCompetitionStatusLabel,
  isCompetitionBlockedForPublic,
} from '../../utils/competitionEngine';

export const CompetitionsPage: React.FC<{
  initialCategory?: 'all' | CompetitionCategory;
  onOpenStandings: (compId: string) => void;
  onOpenMatches: (compId: string) => void;
  onOpenAfricanLeague?: () => void;
  onOpenAccessPathway?: () => void;
  onOpenAdmin: () => void;
}> = ({ initialCategory = 'all', onOpenStandings, onOpenMatches, onOpenAfricanLeague, onOpenAccessPathway, onOpenAdmin }) => {
  const { state, t, tCat, tFmt, tStatus, tGender, tComp, tDynamic, getEntity } = useMocambola();
  const [cat, setCat] = useState<'all' | CompetitionCategory>(initialCategory);
  const [seasonScope, setSeasonScope] = useState<'all' | 'current' | 'archived'>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'Masculino' | 'Feminino'>('all');

  React.useEffect(() => {
    setCat(initialCategory);
  }, [initialCategory]);

  const internalCompetitions = useMemo(
    () =>
      state.competitions.filter(
        (c) => c.category !== 'africano' && c.id !== 'comp-caf-2026' && c.entityId !== 'ent-caf'
      ),
    [state.competitions]
  );

  const archivedCount = useMemo(
    () => internalCompetitions.filter((c) => Boolean(c.archived)).length,
    [internalCompetitions]
  );

  const filtered = useMemo(
    () =>
      internalCompetitions.filter((c) => {
        if (cat !== 'all' && c.category !== cat) return false;
        if (genderFilter !== 'all' && c.gender !== genderFilter && c.gender !== 'Misto') return false;
        if (seasonScope === 'current' && c.archived) return false;
        if (seasonScope === 'archived' && !c.archived) return false;
        return true;
      }),
    [internalCompetitions, cat, seasonScope, genderFilter]
  );

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E4E6EB]">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-[#111318]">
            {cat === 'africano' ? t('african.title') : t('nav.competitions')}
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            {cat === 'africano' ? t('african.desc') : t('comp.desc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenAccessPathway && (
            <button
              type="button"
              onClick={onOpenAccessPathway}
              className="px-4 py-2 bg-[#0B6633] hover:bg-[#095329] text-white text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Acesso ao Moçambola
            </button>
          )}
          <button
            onClick={onOpenAdmin}
            className="px-4 py-2 bg-[#111318] hover:bg-[#FF4B44] text-white text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            {cat === 'africano' ? t('african.selectChampions') : t('comp.manageAdmin')}
          </button>
        </div>
      </div>

      {archivedCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          {(
            [
              ['all', `${t('comp.allSeasons')} (${state.competitions.length})`],
              ['current', `${t('comp.currentSeason')} (${state.competitions.length - archivedCount})`],
              ['archived', `${t('comp.archivedSeasons')} (${archivedCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSeasonScope(id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                seasonScope === id
                  ? 'bg-[#0B6633] border-[#0B6633] text-white'
                  : 'bg-white border-[#D1D5DB] text-[#374151]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-xs font-bold text-[#374151]">{t('common.gender')}:</span>
        {(
          [
            ['all', t('comp.allGenders')],
            ['Masculino', tGender('Masculino')],
            ['Feminino', tGender('Feminino')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setGenderFilter(id)}
            className={`px-3 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
              genderFilter === id
                ? 'bg-[#0B6633] border-[#0B6633] text-white'
                : 'bg-white border-[#D1D5DB] text-[#374151]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setCat('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-full border whitespace-nowrap shrink-0 cursor-pointer ${
            cat === 'all'
              ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
              : 'bg-white border-[#D1D5DB] text-[#374151]'
          }`}
        >
          {t('comp.all')} ({internalCompetitions.length})
        </button>
        {(Object.keys(CATEGORY_LABELS) as CompetitionCategory[])
          .filter((k) => k !== 'africano')
          .map((k) => (
          <button
            key={k}
            onClick={() => setCat(k)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-full border whitespace-nowrap shrink-0 cursor-pointer ${
              cat === k
                ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                : 'bg-white border-[#D1D5DB] text-[#374151]'
            }`}
          >
            {tCat(k)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((rawComp) => {
          const c = tComp(rawComp);
          const entity = getEntity(c.entityId);
          const isAfrican = c.category === 'africano';
          const isBlocked = isCompetitionBlockedForPublic(rawComp, state);
          return (
            <div
              key={c.id}
              className={`border rounded-[3px] p-5 flex flex-col justify-between ${
                c.archived
                  ? 'bg-slate-50/75 border-slate-300'
                  : isBlocked
                  ? 'bg-amber-50/40 border-amber-300'
                  : isAfrican
                  ? 'bg-white border-emerald-400 ring-1 ring-emerald-200'
                  : 'bg-white border-[#E4E6EB]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5A6270] mb-1.5">
                  <span className={`font-semibold ${isAfrican ? 'text-emerald-700' : 'text-[#FF4B44]'}`}>
                    {isAfrican ? '🌍 ' : ''}
                    {tCat(c.category)} · {tDynamic(c.ageGroup)} · {tGender(c.gender)}
                  </span>
                  <span
                    className={`font-semibold ${
                      isBlocked
                        ? 'text-amber-800'
                        : c.archived
                        ? 'text-slate-600'
                        : 'text-[#5A6270]'
                    }`}
                  >
                    {c.archived
                      ? t('comp.archivedConsulta')
                      : isBlocked
                      ? getCompetitionStatusLabel(rawComp.status, rawComp.archived)
                      : c.awaitingTeamsUpdate
                      ? t('comp.standbyTeams')
                      : tStatus(c.status)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  {c.id.includes('mocambola') && <BrandMark size={28} />}
                  <h2 className="font-display font-extrabold text-2xl text-[#111318] leading-tight">
                    {c.name}
                  </h2>
                </div>
                <p className="text-xs text-[#5A6270] mt-1">
                  {entity?.name || 'FMF'} · {c.province} · {tFmt(c.format)}
                </p>
                <p className="text-xs text-[#374151] mt-3 leading-relaxed line-clamp-3">
                  {c.regulations}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#111318] tabular-nums">
                  {c.clubIds.length} {t('home.teamsCount')} · {t('comp.season')} {c.season}
                </span>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  {isAfrican && onOpenAfricanLeague ? (
                    <button
                      onClick={onOpenAfricanLeague}
                      className="text-emerald-700 hover:underline cursor-pointer"
                    >
                      {t('nav.africanLeague')} →
                    </button>
                  ) : (
                    <>
                      {c.format !== 'eliminatoria' && (
                        <button
                          onClick={() => onOpenStandings(c.id)}
                          className="text-[#FF4B44] hover:underline cursor-pointer"
                        >
                          {t('nav.standings')}
                        </button>
                      )}
                      <button
                        onClick={() => onOpenMatches(c.id)}
                        className="text-[#111318] hover:text-[#FF4B44] cursor-pointer"
                      >
                        {t('matches.calendar')} →
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TransfersPage: React.FC<{
  onSelectClub?: (clubId: string) => void;
}> = ({ onSelectClub }) => {
  const { state, t, tDate, tStatus, tTransferType, tPos, tDynamic, getClub } = useMocambola();
  const [statusFilter, setStatusFilter] = useState<'all' | 'concluida' | 'pendente' | 'rejeitada'>('all');

  const filtered = state.transfers.filter(
    (tr) => statusFilter === 'all' || tr.status === statusFilter
  );

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="pb-5 mb-6 border-b border-[#E4E6EB]">
        <h1 className="font-display font-extrabold text-3xl text-[#111318]">
          {t('transfers.title')}
        </h1>
        <p className="text-sm text-[#5A6270] mt-1">
          {t('transfers.desc')}
        </p>
      </div>

      <div className="flex items-center gap-1.5 mb-5">
        {(
          [
            ['all', t('comp.all')],
            ['concluida', t('transfers.completed')],
            ['pendente', t('transfers.pending')],
            ['rejeitada', t('transfers.rejected')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setStatusFilter(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border cursor-pointer ${
              statusFilter === id
                ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                : 'bg-white border-[#D1D5DB] text-[#374151]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="border border-[#E4E6EB] rounded-[3px] divide-y divide-[#E4E6EB] bg-white">
        {filtered.map((tr) => {
          const from = getClub(tr.fromClubId);
          const to = getClub(tr.toClubId);
          return (
            <div
              key={tr.id}
              className="px-4 py-3.5 grid grid-cols-1 md:grid-cols-[1.2fr_1.6fr_130px_110px_100px] items-center gap-3 text-xs"
            >
              <div>
                <p className="font-bold text-sm text-[#111318]">{tr.playerName}</p>
                <p className="text-[#5A6270]">{tPos(tr.position)} · {tDate(tr.date)}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => from && onSelectClub?.(from.id)}
                  className="flex items-center gap-1.5 min-w-0 hover:text-[#FF4B44] cursor-pointer"
                >
                  {from && (
                    <ClubCrest
                      clubId={from.id}
                      logoUrl={from.logoUrl}
                      shortName={from.shortName}
                      primaryColor={from.primaryColor}
                      secondaryColor={from.secondaryColor}
                      shieldStyle={from.shieldStyle}
                      size={20}
                    />
                  )}
                  <span className="truncate font-medium">{from?.shortName || tr.fromClubId}</span>
                </button>
                <ArrowRight className="w-4 h-4 text-[#FF4B44] shrink-0" />
                <button
                  type="button"
                  onClick={() => to && onSelectClub?.(to.id)}
                  className="flex items-center gap-1.5 min-w-0 hover:text-[#FF4B44] cursor-pointer"
                >
                  {to && (
                    <ClubCrest
                      clubId={to.id}
                      logoUrl={to.logoUrl}
                      shortName={to.shortName}
                      primaryColor={to.primaryColor}
                      secondaryColor={to.secondaryColor}
                      shieldStyle={to.shieldStyle}
                      size={20}
                    />
                  )}
                  <span className="truncate font-semibold text-[#111318]">{to?.shortName || tr.toClubId}</span>
                </button>
              </div>
              <span className="text-[#5A6270]">{tTransferType(tr.type)}</span>
              <span className="font-semibold text-[#111318] tabular-nums">{tDynamic(tr.feeMzn)}</span>
              <span
                className={`font-semibold md:text-right ${
                  tr.status === 'concluida'
                    ? 'text-emerald-700'
                    : tr.status === 'pendente'
                    ? 'text-amber-600'
                    : 'text-red-600'
                }`}
              >
                {tStatus(tr.status)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const NewsPage: React.FC<{ onSelectNews: (a: NewsArticle) => void }> = ({
  onSelectNews,
}) => {
  const { state, t, tDate, tNewsCat, tNews } = useMocambola();
  const [cat, setCat] = useState<'all' | NewsCategory>('all');
  const cats: NewsCategory[] = ['Moçambola', 'Taça', 'Feminino', 'Formação', 'Transferências', 'Comunicado'];
  const filtered = state.news
    .filter((n) => (!n.status || n.status === 'publicado') && (cat === 'all' || n.category === cat))
    .map((n) => tNews(n));

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="pb-5 mb-6 border-b border-[#E4E6EB]">
        <h1 className="font-display font-extrabold text-3xl text-[#111318]">
          {t('news.title')}
        </h1>
        <p className="text-sm text-[#5A6270] mt-1">
          {t('news.desc')}
        </p>
      </div>

      <div className="flex items-center gap-1.5 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setCat('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-full border whitespace-nowrap cursor-pointer ${
            cat === 'all' ? 'bg-[#FF4B44] border-[#FF4B44] text-white' : 'bg-white border-[#D1D5DB]'
          }`}
        >
          {t('comp.all')}
        </button>
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-full border whitespace-nowrap cursor-pointer ${
              cat === c ? 'bg-[#FF4B44] border-[#FF4B44] text-white' : 'bg-white border-[#D1D5DB]'
            }`}
          >
            {tNewsCat(c)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filtered.map((article) => (
          <button
            key={article.id}
            onClick={() => onSelectNews(article)}
            className="group border border-[#E4E6EB] rounded-[3px] overflow-hidden bg-white text-left hover:border-[#111318] transition-colors flex flex-col cursor-pointer"
          >
            {article.imageUrl ? (
              <img
                src={article.imageUrl}
                alt={article.title}
                className="w-full h-40 object-cover"
              />
            ) : (
              <EditorialVisual
                theme={article.visualTheme}
                label={tNewsCat(article.category)}
                compact
                className="w-full h-40"
              />
            )}
            <div className="p-4 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-[#5A6270] mb-1.5">
                  <span className="font-semibold text-[#FF4B44]">{tNewsCat(article.category)}</span> ·{' '}
                  {tDate(article.date)}
                </p>
                <h2 className="font-bold text-sm text-[#111318] leading-snug group-hover:text-[#FF4B44] transition-colors mb-2">
                  {article.title}
                </h2>
                <p className="text-xs text-[#5A6270] line-clamp-3">{article.summary}</p>
              </div>
              <p className="text-[11px] font-semibold text-[#111318] mt-3">{t('news.readMore')}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export const MediaPage: React.FC<{ onSelectMedia: (m: MediaItem) => void }> = ({
  onSelectMedia,
}) => {
  const { state, t, tMediaType, tNewsCat, tMedia } = useMocambola();
  const [typeFilter, setTypeFilter] = useState<'all' | 'video' | 'foto' | 'destaque'>('all');
  const filtered = state.media
    .filter((m) => (!m.status || m.status === 'publicado') && (typeFilter === 'all' || m.type === typeFilter))
    .map((m) => tMedia(m));

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="pb-5 mb-6 border-b border-[#E4E6EB]">
        <h1 className="font-display font-extrabold text-3xl text-[#111318]">
          {t('media.title')}
        </h1>
        <p className="text-sm text-[#5A6270] mt-1">
          {t('media.desc')}
        </p>
      </div>

      <div className="flex items-center gap-1.5 mb-6">
        {(
          [
            ['all', t('media.all')],
            ['video', t('media.videos')],
            ['destaque', t('media.highlights')],
            ['foto', t('media.photos')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTypeFilter(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border cursor-pointer ${
              typeFilter === id ? 'bg-[#FF4B44] border-[#FF4B44] text-white' : 'bg-white border-[#D1D5DB]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <button
            key={item.id}
            onClick={() => onSelectMedia(item)}
            className="group border border-[#E4E6EB] rounded-[3px] overflow-hidden bg-white text-left hover:border-[#111318] transition-colors cursor-pointer"
          >
            {item.mediaUrl ? (
              <div className="relative w-full h-44 overflow-hidden bg-[#111318]">
                <img
                  src={item.mediaUrl}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                {item.type !== 'foto' && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <span className="w-11 h-11 rounded-full bg-white/90 text-[#111318] flex items-center justify-center">
                      <Play className="w-5 h-5 fill-current ms-0.5" />
                    </span>
                  </span>
                )}
              </div>
            ) : (
              <EditorialVisual
                theme={item.visualTheme}
                label={tNewsCat(item.category)}
                showPlayIcon={item.type !== 'foto'}
                className="w-full h-44"
              />
            )}
            <div className="p-4">
              <p className="text-[11px] text-[#5A6270] mb-1 flex items-center gap-1.5">
                {item.type !== 'foto' && <Play className="w-3 h-3 text-[#FF4B44] fill-current" />}
                <span className="font-semibold text-[#FF4B44]">{tMediaType(item.type)}</span>
                <span>·</span>
                <span>{item.duration}</span>
                <span>·</span>
                <span className="tabular-nums">{item.views.toLocaleString('pt-PT')} {t('media.views')}</span>
              </p>
              <h2 className="font-bold text-sm text-[#111318] leading-snug group-hover:text-[#FF4B44] transition-colors">
                {item.title}
              </h2>
              <p className="text-xs text-[#5A6270] mt-1.5 line-clamp-2">{item.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
