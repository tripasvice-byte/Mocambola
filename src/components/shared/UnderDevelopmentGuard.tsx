import React from 'react';
import { Home } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';

interface UnderDevelopmentGuardProps {
  competitionName?: string;
  onGoHome: () => void;
}

export const UnderDevelopmentGuard: React.FC<UnderDevelopmentGuardProps> = ({
  competitionName,
  onGoHome,
}) => {
  const { t } = useMocambola();
  return (
    <div className="w-full min-h-[65vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-white border border-[#E4E6EB] rounded-md shadow-sm p-8 sm:p-10 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-3xl mx-auto">
          🚧
        </div>

        <div className="space-y-2">
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#111318]">
            {t('underDev.title')}
          </h1>
          {competitionName && (
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B6633]">
              {competitionName}
            </p>
          )}
        </div>

        <div className="space-y-2 text-sm text-[#4B5563] leading-relaxed">
          <p className="font-semibold text-[#111318]">
            {t('underDev.unavailable')}
          </p>
          <p>{t('underDev.working')}</p>
          <p className="text-xs text-[#6B7280] pt-1">{t('underDev.thanks')}</p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#0B6633] hover:bg-[#084D26] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{t('underDev.backHome')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
