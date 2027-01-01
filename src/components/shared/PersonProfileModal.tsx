import React from 'react';
import { Award, CheckCircle2, ShieldAlert, User, X } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { ClubStaffMember, Coach } from '../../types';
import {
  getCoachVerification,
  getVerificationStatus,
  STAFF_CATEGORY_LABELS,
  VERIFICATION_META,
} from '../../utils/dataVerification';
import { BrandMark } from './BrandMark';
import { ClubCrest } from './ClubCrest';

export type ProfilePersonPayload =
  | { kind: 'coach'; data: Coach }
  | { kind: 'staff'; data: ClubStaffMember };

export const PersonProfileModal: React.FC<{
  person: ProfilePersonPayload;
  onClose: () => void;
  onSelectClub?: (clubId: string) => void;
}> = ({ person, onClose, onSelectClub }) => {
  const { getClub } = useMocambola();
  const isCoach = person.kind === 'coach';
  const data = person.data;
  const club = getClub(data.clubId);

  const fullName = isCoach ? person.data.name : person.data.fullName;
  const roleTitle = isCoach
    ? person.data.roleTitle || 'Treinador Principal'
    : person.data.roleTitle;
  const category = isCoach
    ? person.data.roleCategory || 'equipa_tecnica'
    : person.data.category;
  const verificationStatus = isCoach
    ? getCoachVerification(person.data)
    : getVerificationStatus(person.data.dataMeta);
  const vMeta = VERIFICATION_META[verificationStatus];
  const photoUrl = data.photoUrl;
  const nationality = data.nationality?.trim() || '';
  const dataMeta = data.dataMeta;
  const achievements = data.achievements || [];
  const careerHistory = data.careerHistory || [];
  const legacyHistory = isCoach ? person.data.history || [] : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={fullName}
    >
      <div
        className="relative w-full max-w-2xl bg-white text-[#111318] rounded-md border border-[#E4E6EB] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E4E6EB] bg-[#F8FAFC] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-3">
            <BrandMark size={22} />
            <h2 className="font-display font-bold text-base sm:text-lg truncate">
              Perfil · {STAFF_CATEGORY_LABELS[category]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#5A6270] hover:text-[#111318] hover:bg-[#E2E8F0] cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {/* Identity header */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-[#F5F6F8] border border-[#E4E6EB] rounded-md p-4">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={fullName}
                className="w-24 h-24 rounded-md object-cover border border-[#CBD5E1] shrink-0 bg-white"
              />
            ) : (
              <div className="w-24 h-24 rounded-md border border-[#CBD5E1] bg-slate-200 flex flex-col items-center justify-center text-slate-500 text-center p-2 shrink-0">
                <User className="w-8 h-8 mb-1" />
                <span className="text-[9px] font-semibold leading-tight">
                  Fotografia não disponível
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#022C16] text-white text-[10px] font-bold">
                  {STAFF_CATEGORY_LABELS[category]}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${vMeta.badgeClass}`}
                >
                  {verificationStatus === 'verificado' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <ShieldAlert className="w-3 h-3" />
                  )}
                  {vMeta.label}
                </span>
              </div>
              <h3 className="font-display font-extrabold text-2xl leading-tight text-[#111318]">
                {fullName}
              </h3>
              <p className="text-sm font-semibold text-[#374151]">{roleTitle}</p>
              {club && (
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectClub) {
                      onClose();
                      onSelectClub(club.id);
                    }
                  }}
                  className="inline-flex items-center gap-2 pt-1 text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                >
                  <ClubCrest
                    clubId={club.id}
                    logoUrl={club.logoUrl}
                    shortName={club.shortName}
                    primaryColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    shieldStyle={club.shieldStyle}
                    size={22}
                  />
                  <span>{club.name}</span>
                </button>
              )}
            </div>
          </div>

          {/* Core public attributes */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="border border-[#E4E6EB] rounded p-3">
              <p className="text-[11px] text-[#5A6270]">Nacionalidade</p>
              <p className="font-semibold text-[#111318] mt-0.5">
                {nationality || 'Informação ainda não disponível'}
              </p>
            </div>
            <div className="border border-[#E4E6EB] rounded p-3">
              <p className="text-[11px] text-[#5A6270]">
                {isCoach ? 'Licença Técnica' : 'Época de Vínculo'}
              </p>
              <p className="font-semibold text-[#111318] mt-0.5">
                {isCoach
                  ? person.data.license || 'Informação ainda não disponível'
                  : person.data.season || 'Informação ainda não disponível'}
              </p>
            </div>
            <div className="border border-[#E4E6EB] rounded p-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[#5A6270]">Estado Actual</p>
              <p className="font-semibold text-[#111318] mt-0.5 capitalize">
                {data.status === 'ativo'
                  ? 'Em funções'
                  : data.status === 'suspenso'
                  ? 'Suspenso'
                  : 'Sem vínculo confirmado'}
              </p>
            </div>
          </div>

          {/* Verification source metadata */}
          {(dataMeta?.sourceName || dataMeta?.lastUpdatedAt || dataMeta?.verifiedBy) && (
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-[11px] text-[#475569] flex flex-wrap gap-x-4 gap-y-1">
              {dataMeta.sourceName && (
                <span>
                  <strong>Fonte:</strong> {dataMeta.sourceName}
                </span>
              )}
              {dataMeta.lastUpdatedAt && (
                <span>
                  <strong>Actualizado em:</strong> {dataMeta.lastUpdatedAt.slice(0, 10)}
                </span>
              )}
              {dataMeta.verifiedBy && (
                <span>
                  <strong>Validado por:</strong> {dataMeta.verifiedBy}
                </span>
              )}
            </div>
          )}

          {/* Achievements */}
          <div>
            <h4 className="font-display font-bold text-sm text-[#111318] mb-2 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              Conquistas Verificadas
            </h4>
            {achievements.length > 0 ? (
              <ul className="space-y-1 text-[#374151]">
                {achievements.map((a, i) => (
                  <li key={i} className="px-3 py-1.5 rounded bg-[#F8F9FA] border border-[#E4E6EB]">
                    {a}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#64748B] italic">Informação ainda não disponível.</p>
            )}
          </div>

          {/* Professional career history */}
          <div>
            <h4 className="font-display font-bold text-sm text-[#111318] mb-2">
              Histórico Profissional
            </h4>
            {careerHistory.length > 0 ? (
              <div className="overflow-x-auto border border-[#E4E6EB] rounded">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                      <th className="py-2 px-3 text-left">Época</th>
                      <th className="py-2 px-3 text-left">Clube</th>
                      <th className="py-2 px-3 text-left">Função / Competição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F5]">
                    {careerHistory.map((h, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 tabular-nums font-semibold">{h.season}</td>
                        <td className="py-2 px-3 font-medium text-[#111318]">{h.clubName}</td>
                        <td className="py-2 px-3 text-[#475569]">
                          {h.role || h.competitionName || 'Informação ainda não disponível'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : legacyHistory.length > 0 ? (
              <ul className="space-y-1 text-[#374151]">
                {legacyHistory.map((h, i) => (
                  <li key={i} className="py-1.5 border-b border-[#E4E6EB] last:border-0">
                    {h}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#64748B] italic">Informação ainda não disponível.</p>
            )}
          </div>

          <p className="text-[10px] text-[#64748B] pt-2 border-t border-[#E4E6EB]">
            Nota de privacidade: contactos pessoais privados, documentos de identificação e moradas
            não são apresentados publicamente.
          </p>
        </div>
      </div>
    </div>
  );
};
