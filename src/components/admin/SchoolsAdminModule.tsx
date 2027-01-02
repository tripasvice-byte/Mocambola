import React, { useMemo, useState } from 'react';
import {
  Edit2,
  GraduationCap,
  MapPin,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { TODAY_ISO } from '../../data/seedData';
import { useMocambola } from '../../store/MocambolaContext';
import { Club, Competition, Player, School } from '../../types';
import { CURRENT_SEASON, MOZAMBIQUE_DISTRICTS, PROVINCES } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';

const TERRITORIAL_PROVINCES = PROVINCES.filter((p) => p !== 'Nacional');

type TabKey = 'escolas' | 'equipas' | 'jogadores' | 'competicoes';

export const SchoolsAdminModule: React.FC = () => {
  const {
    state,
    activeUser,
    saveSchool,
    deleteSchool,
    saveClub,
    deleteClub,
    savePlayer,
    deletePlayer,
    saveCompetition,
    tDate,
  } = useMocambola();

  // Force Jogos Escolares scope even if opened directly
  const { schools, clubs, players, competitions } = useScopedLeagueData({
    league: 'escolar',
  });

  const [tab, setTab] = useState<TabKey>('escolas');
  const [search, setSearch] = useState('');
  const [filterProvince, setFilterProvince] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');

  // School modal state
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [schoolForm, setSchoolForm] = useState<Partial<School>>({});

  // School team modal state
  const [editingTeam, setEditingTeam] = useState<Club | null>(null);
  const [teamForm, setTeamForm] = useState<Partial<Club>>({});

  // School player modal state
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [playerForm, setPlayerForm] = useState<Partial<Player>>({});

  // Inter-school competition modal state
  const [editingComp, setEditingComp] = useState<Competition | null>(null);
  const [compForm, setCompForm] = useState<Partial<Competition>>({});

  const allSchools = useMemo(() => {
    return schools.filter((sc) => {
      if (filterProvince && sc.province !== filterProvince) return false;
      if (filterDistrict && sc.district !== filterDistrict) return false;
      if (
        search &&
        !`${sc.name} ${sc.shortName} ${sc.province} ${sc.district} ${sc.director}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [schools, filterProvince, filterDistrict, search]);

  const schoolTeams = useMemo(() => {
    return clubs.filter((c) => {
      if (filterProvince && c.province !== filterProvince) return false;
      if (filterDistrict && c.district !== filterDistrict) return false;
      if (
        search &&
        !`${c.name} ${c.shortName} ${c.province} ${c.district}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [clubs, filterProvince, filterDistrict, search]);

  const schoolPlayers = useMemo(() => {
    const teamSet = new Set(schoolTeams.map((t) => t.id));
    return players.filter((p) => {
      if ((filterProvince || filterDistrict) && !teamSet.has(p.clubId)) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [players, schoolTeams, filterProvince, filterDistrict, search]);

  const schoolCompetitions = useMemo(() => {
    return competitions.filter((c) => {
      if (filterProvince && c.province !== filterProvince) return false;
      if (filterDistrict && c.district !== filterDistrict) return false;
      if (search && !c.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [competitions, filterProvince, filterDistrict, search]);

  const openNewSchool = () => {
    const defaultProv =
      filterProvince ||
      (activeUser.province && activeUser.province !== 'Nacional' ? activeUser.province : 'Maputo Cidade');
    const defaultDist =
      filterDistrict || MOZAMBIQUE_DISTRICTS[defaultProv]?.[0] || 'KaMpfumo';
    setEditingSchool({ id: '' } as School);
    setSchoolForm({
      name: '',
      shortName: '',
      province: defaultProv,
      district: defaultDist,
      city: defaultDist,
      director: '',
      email: '',
      phone: '',
      primaryColor: '#7C3AED',
      secondaryColor: '#FDE047',
      studentCount: 1500,
      status: 'ativo',
    });
  };

  const openEditSchool = (sc: School) => {
    setEditingSchool(sc);
    setSchoolForm({ ...sc });
  };

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolForm.name || !schoolForm.province || !schoolForm.district) return;
    saveSchool({
      ...(editingSchool?.id ? { id: editingSchool.id } : {}),
      name: schoolForm.name,
      shortName: schoolForm.shortName || schoolForm.name.slice(0, 14),
      province: schoolForm.province,
      district: schoolForm.district,
      city: schoolForm.city || schoolForm.district,
      director: schoolForm.director || 'Direção Escolar',
      email: schoolForm.email || '',
      phone: schoolForm.phone || '',
      primaryColor: schoolForm.primaryColor || '#7C3AED',
      secondaryColor: schoolForm.secondaryColor || '#FDE047',
      studentCount: Number(schoolForm.studentCount) || 0,
      status: schoolForm.status || 'ativo',
    });
    setEditingSchool(null);
  };

  const openNewTeam = () => {
    const firstSchool = allSchools[0] || schools[0];
    setEditingTeam({ id: '' } as Club);
    setTeamForm({
      name: firstSchool ? `Equipa ${firstSchool.shortName}` : '',
      shortName: '',
      schoolId: firstSchool?.id || '',
      province: firstSchool?.province || 'Maputo Cidade',
      district: firstSchool?.district || 'KaMpfumo',
      city: firstSchool?.city || 'Maputo',
      founded: 2024,
      primaryColor: firstSchool?.primaryColor || '#7C3AED',
      secondaryColor: firstSchool?.secondaryColor || '#FDE047',
      shieldStyle: 'classic',
      stadiumId: state.stadiums[0]?.id || 'std-costa',
      president: firstSchool?.director || '',
      email: firstSchool?.email || '',
      entityId: 'ent-escolar',
      leagueScope: 'escolar',
      isSchoolTeam: true,
      titles: 0,
    });
  };

  const handleSaveTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamForm.name || !teamForm.schoolId) return;
    const sc = schools.find((x) => x.id === teamForm.schoolId);
    saveClub({
      ...(editingTeam?.id ? { id: editingTeam.id } : {}),
      name: teamForm.name,
      shortName: (teamForm.shortName || teamForm.name.slice(0, 4)).toUpperCase(),
      schoolId: teamForm.schoolId,
      isSchoolTeam: true,
      leagueScope: 'escolar',
      province: sc?.province || teamForm.province || 'Maputo Cidade',
      district: sc?.district || teamForm.district || 'KaMpfumo',
      city: sc?.city || teamForm.city || 'Maputo',
      founded: Number(teamForm.founded) || 2024,
      primaryColor: teamForm.primaryColor || sc?.primaryColor || '#7C3AED',
      secondaryColor: teamForm.secondaryColor || sc?.secondaryColor || '#FDE047',
      shieldStyle: teamForm.shieldStyle || 'classic',
      stadiumId: teamForm.stadiumId || 'std-costa',
      president: teamForm.president || sc?.director || '',
      email: teamForm.email || sc?.email || '',
      entityId: 'ent-escolar',
      titles: Number(teamForm.titles) || 0,
    });
    setEditingTeam(null);
  };

  const openNewPlayer = () => {
    const firstTeam = schoolTeams[0];
    setEditingPlayer({ id: '' } as Player);
    setPlayerForm({
      name: '',
      number: 10,
      position: 'AVA',
      nationality: 'Moçambique',
      age: 16,
      heightCm: 173,
      preferredFoot: 'Direito',
      clubId: firstTeam?.id || '',
      schoolId: firstTeam?.schoolId || '',
      leagueScope: 'escolar',
      status: 'ativo',
      goals: 0,
      assists: 0,
      shots: 0,
      passes: 0,
      minutes: 0,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      history: [],
    });
  };

  const handleSavePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerForm.name || !playerForm.clubId) return;
    const team = clubs.find((c) => c.id === playerForm.clubId);
    savePlayer({
      ...(editingPlayer?.id ? { id: editingPlayer.id } : {}),
      name: playerForm.name,
      number: Number(playerForm.number) || 10,
      position: playerForm.position || 'MED',
      nationality: playerForm.nationality || 'Moçambique',
      age: Number(playerForm.age) || 16,
      heightCm: Number(playerForm.heightCm) || 172,
      preferredFoot: playerForm.preferredFoot || 'Direito',
      clubId: playerForm.clubId,
      schoolId: team?.schoolId || playerForm.schoolId,
      leagueScope: 'escolar',
      status: playerForm.status || 'ativo',
      goals: Number(playerForm.goals) || 0,
      assists: Number(playerForm.assists) || 0,
      shots: Number(playerForm.shots) || 0,
      passes: Number(playerForm.passes) || 0,
      minutes: Number(playerForm.minutes) || 0,
      saves: Number(playerForm.saves) || 0,
      yellowCards: Number(playerForm.yellowCards) || 0,
      redCards: Number(playerForm.redCards) || 0,
      history:
        playerForm.history && playerForm.history.length > 0
          ? playerForm.history
          : [`${team?.name || 'Equipa Escolar'} (${CURRENT_SEASON}–)`],
    });
    setEditingPlayer(null);
  };

  const openNewComp = () => {
    const prov = filterProvince || 'Maputo Cidade';
    const dist = filterDistrict || MOZAMBIQUE_DISTRICTS[prov]?.[0] || 'KaMpfumo';
    setEditingComp({ id: '' } as Competition);
    setCompForm({
      name: `Torneio Interescolar ${dist} ${CURRENT_SEASON}`,
      shortName: `Escolar ${dist}`,
      category: 'escolar',
      leagueScope: 'escolar',
      ageGroup: 'Sub-17 Escolar',
      gender: 'Misto',
      season: CURRENT_SEASON,
      format: 'grupos_eliminatoria',
      entityId: 'ent-escolar',
      province: prov,
      district: dist,
      status: 'ativa',
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      cafChampionsSlots: 0,
      cafConfedSlots: 0,
      relegationSlots: 0,
      regulations: 'Competição oficial dos Jogos Escolares organizada por província, distrito e escola.',
      clubIds: schoolTeams.slice(0, 4).map((t) => t.id),
      currentRound: 1,
      totalRounds: 4,
    });
  };

  const handleSaveComp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compForm.name || !compForm.province) return;
    saveCompetition({
      ...(editingComp?.id ? { id: editingComp.id } : {}),
      name: compForm.name,
      shortName: compForm.shortName || compForm.name.slice(0, 18),
      category: 'escolar',
      leagueScope: 'escolar',
      ageGroup: compForm.ageGroup || 'Sub-17 Escolar',
      gender: compForm.gender || 'Misto',
      season: compForm.season || CURRENT_SEASON,
      format: compForm.format || 'grupos_eliminatoria',
      entityId: 'ent-escolar',
      province: compForm.province,
      district: compForm.district || undefined,
      status: compForm.status || 'ativa',
      pointsWin: Number(compForm.pointsWin) || 3,
      pointsDraw: Number(compForm.pointsDraw) || 1,
      pointsLoss: Number(compForm.pointsLoss) || 0,
      cafChampionsSlots: 0,
      cafConfedSlots: 0,
      relegationSlots: 0,
      regulations: compForm.regulations || '',
      clubIds: compForm.clubIds || [],
      currentRound: Number(compForm.currentRound) || 1,
      totalRounds: Number(compForm.totalRounds) || 4,
    });
    setEditingComp(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-extrabold uppercase tracking-wider">
            <GraduationCap className="w-3.5 h-3.5" />
            JOGOS ESCOLARES · ESTRUTURA INDEPENDENTE
          </span>
          <h1 className="text-xl font-extrabold text-[#1A1A1A] mt-2">
            Gestão de Escolas, Equipas Escolares e Competições
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Organização hierárquica por Província, Distrito e Escola sem mistura com clubes seniores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'escolas' && (
            <button
              onClick={openNewSchool}
              className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Registar Escola
            </button>
          )}
          {tab === 'equipas' && (
            <button
              onClick={openNewTeam}
              className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Registar Equipa Escolar
            </button>
          )}
          {tab === 'jogadores' && (
            <button
              onClick={openNewPlayer}
              className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Registar Jogador Escolar
            </button>
          )}
          {tab === 'competicoes' && (
            <button
              onClick={openNewComp}
              className="px-4 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Nova Competição Escolar
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-gray-400">Escolas Registadas</p>
          <p className="text-2xl font-extrabold text-[#1A1A1A] mt-1">{allSchools.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-gray-400">Equipas Escolares</p>
          <p className="text-2xl font-extrabold text-[#7C3AED] mt-1">{schoolTeams.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-gray-400">Atletas Escolares</p>
          <p className="text-2xl font-extrabold text-[#0B6633] mt-1">{schoolPlayers.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-gray-400">Torneios entre Escolas</p>
          <p className="text-2xl font-extrabold text-[#E84D28] mt-1">{schoolCompetitions.length}</p>
        </div>
      </div>

      {/* Tabs + Territorial Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'escolas', label: 'Escolas', icon: GraduationCap },
              { id: 'equipas', label: 'Equipas Escolares', icon: Users },
              { id: 'jogadores', label: 'Jogadores Escolares', icon: Users },
              { id: 'competicoes', label: 'Competições entre Escolas', icon: Trophy },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 w-44"
            />
          </div>
          <select
            value={filterProvince}
            onChange={(e) => {
              setFilterProvince(e.target.value);
              setFilterDistrict('');
            }}
            className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-50 font-medium"
          >
            <option value="">Todas as Províncias</option>
            {TERRITORIAL_PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={filterDistrict}
            onChange={(e) => setFilterDistrict(e.target.value)}
            className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-50 font-medium"
          >
            <option value="">Todos os Distritos</option>
            {(filterProvince
              ? MOZAMBIQUE_DISTRICTS[filterProvince] || []
              : Object.values(MOZAMBIQUE_DISTRICTS).flat()
            ).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab 1: Schools */}
      {tab === 'escolas' && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {allSchools.map((sc) => {
            const teamCount = clubs.filter((c) => c.schoolId === sc.id).length;
            const athleteCount = players.filter((p) => p.schoolId === sc.id).length;
            return (
              <div
                key={sc.id}
                className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0"
                        style={{ backgroundColor: sc.primaryColor || '#7C3AED' }}
                      >
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-sm text-[#1A1A1A]">{sc.name}</h3>
                        <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />
                          {sc.province} · {sc.district}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        sc.status === 'ativo'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {sc.status}
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-gray-50 rounded p-2">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Equipas</p>
                      <p className="font-extrabold text-[#1A1A1A]">{teamCount}</p>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Atletas</p>
                      <p className="font-extrabold text-[#1A1A1A]">{athleteCount}</p>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Alunos</p>
                      <p className="font-extrabold text-[#1A1A1A]">{sc.studentCount || 0}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-2.5">
                    Direção: <span className="font-semibold text-gray-700">{sc.director}</span>
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    onClick={() => openEditSchool(sc)}
                    className="px-2.5 py-1.5 rounded border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1"
                  >
                    <Edit2 className="w-3 h-3" /> Editar
                  </button>
                  <button
                    onClick={() => deleteSchool(sc.id)}
                    className="px-2.5 py-1.5 rounded border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Remover
                  </button>
                </div>
              </div>
            );
          })}
          {allSchools.length === 0 && (
            <div className="col-span-full bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
              Nenhuma escola encontrada para o filtro territorial selecionado.
            </div>
          )}
        </div>
      )}

      {/* Tab 2: School Teams */}
      {tab === 'equipas' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-left text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">Equipa Escolar</th>
                  <th className="py-3 px-4">Escola de Origem</th>
                  <th className="py-3 px-4">Província / Distrito</th>
                  <th className="py-3 px-4">Responsável</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {schoolTeams.map((team) => {
                  const sc = schools.find((x) => x.id === team.schoolId);
                  return (
                    <tr key={team.id} className="hover:bg-gray-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <ClubCrest
                            clubId={team.id}
                            logoUrl={team.logoUrl}
                            shortName={team.shortName}
                            primaryColor={team.primaryColor}
                            secondaryColor={team.secondaryColor}
                            shieldStyle={team.shieldStyle}
                            size={28}
                          />
                          <div>
                            <p className="font-bold text-[#1A1A1A]">{team.name}</p>
                            <p className="text-[11px] text-gray-400">{team.shortName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-700">
                        {sc?.name || '—'}
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {team.province} {team.district ? `· ${team.district}` : ''}
                      </td>
                      <td className="py-3 px-4 text-gray-600">{team.president}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => {
                            setEditingTeam(team);
                            setTeamForm({ ...team });
                          }}
                          className="text-blue-600 font-bold hover:underline"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => deleteClub(team.id)}
                          className="text-red-600 font-bold hover:underline"
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: School Players */}
      {tab === 'jogadores' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-left text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">Jogador Escolar</th>
                  <th className="py-3 px-4">Equipa / Escola</th>
                  <th className="py-3 px-4">Posição</th>
                  <th className="py-3 px-4">Idade</th>
                  <th className="py-3 px-4">Golos / Assist.</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {schoolPlayers.map((pl) => {
                  const team = clubs.find((c) => c.id === pl.clubId);
                  const sc = schools.find((s) => s.id === (pl.schoolId || team?.schoolId));
                  return (
                    <tr key={pl.id} className="hover:bg-gray-50/70">
                      <td className="py-3 px-4 font-bold text-[#1A1A1A]">
                        #{pl.number} {pl.name}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-800">{team?.name || '—'}</p>
                        <p className="text-[11px] text-gray-400">
                          {sc ? `${sc.shortName} (${sc.province} · ${sc.district})` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-semibold">{pl.position}</td>
                      <td className="py-3 px-4">{pl.age} anos</td>
                      <td className="py-3 px-4 font-bold">
                        {pl.goals}G · {pl.assists}A
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => {
                            setEditingPlayer(pl);
                            setPlayerForm({ ...pl });
                          }}
                          className="text-blue-600 font-bold hover:underline"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => deletePlayer(pl.id)}
                          className="text-red-600 font-bold hover:underline"
                        >
                          Remover
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Inter-School Competitions */}
      {tab === 'competicoes' && (
        <div className="grid md:grid-cols-2 gap-4">
          {schoolCompetitions.map((comp) => (
            <div key={comp.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-bold uppercase">
                    Jogos Escolares · {comp.province}
                    {comp.district ? ` · ${comp.district}` : ''}
                  </span>
                  <h3 className="text-base font-extrabold text-[#1A1A1A] mt-1.5">{comp.name}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Época {comp.season} · {comp.clubIds.length} equipas escolares inscritas
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingComp(comp);
                    setCompForm({ ...comp });
                  }}
                  className="px-2.5 py-1 rounded border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Editar
                </button>
              </div>
              <p className="text-xs text-gray-600">{comp.regulations}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {comp.clubIds.map((cid) => {
                  const tm = clubs.find((c) => c.id === cid);
                  if (!tm) return null;
                  return (
                    <span
                      key={cid}
                      className="px-2 py-0.5 bg-gray-100 rounded text-[11px] font-semibold text-gray-700"
                    >
                      {tm.shortName}
                    </span>
                  );
                })}
              </div>
              <p className="text-[11px] text-gray-400">
                Jornada {comp.currentRound} de {comp.totalRounds} · Atualizado em {tDate(TODAY_ISO)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* School Modal */}
      {editingSchool && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1A1A1A]">
                {editingSchool.id ? 'Editar Escola' : 'Registar Nova Escola'}
              </h3>
              <button onClick={() => setEditingSchool(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveSchool} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-600 block mb-1">Nome da Escola *</label>
                <input
                  required
                  value={schoolForm.name || ''}
                  onChange={(e) => setSchoolForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  placeholder="Ex.: Escola Secundária Eduardo Mondlane"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Nome Curto</label>
                  <input
                    value={schoolForm.shortName || ''}
                    onChange={(e) => setSchoolForm((f) => ({ ...f, shortName: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Diretor / Responsável</label>
                  <input
                    value={schoolForm.director || ''}
                    onChange={(e) => setSchoolForm((f) => ({ ...f, director: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Província *</label>
                  <select
                    value={schoolForm.province || 'Maputo Cidade'}
                    onChange={(e) => {
                      const prov = e.target.value;
                      setSchoolForm((f) => ({
                        ...f,
                        province: prov,
                        district: MOZAMBIQUE_DISTRICTS[prov]?.[0] || '',
                      }));
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                  >
                    {TERRITORIAL_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Distrito *</label>
                  <select
                    value={schoolForm.district || ''}
                    onChange={(e) => setSchoolForm((f) => ({ ...f, district: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                  >
                    {(MOZAMBIQUE_DISTRICTS[schoolForm.province || 'Maputo Cidade'] || []).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">E-mail Institucional</label>
                  <input
                    type="email"
                    value={schoolForm.email || ''}
                    onChange={(e) => setSchoolForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">N.º de Alunos</label>
                  <input
                    type="number"
                    value={schoolForm.studentCount ?? 0}
                    onChange={(e) =>
                      setSchoolForm((f) => ({ ...f, studentCount: Number(e.target.value) }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingSchool(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7C3AED] text-white rounded-lg font-bold"
                >
                  Guardar Escola
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* School Team Modal */}
      {editingTeam && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1A1A1A]">
                {editingTeam.id ? 'Editar Equipa Escolar' : 'Registar Equipa Escolar'}
              </h3>
              <button onClick={() => setEditingTeam(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveTeam} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-600 block mb-1">Escola Associada *</label>
                <select
                  required
                  value={teamForm.schoolId || ''}
                  onChange={(e) => {
                    const sc = schools.find((x) => x.id === e.target.value);
                    setTeamForm((f) => ({
                      ...f,
                      schoolId: e.target.value,
                      province: sc?.province || f.province,
                      district: sc?.district || f.district,
                      city: sc?.city || f.city,
                      name: f.name || (sc ? `Equipa ${sc.shortName}` : ''),
                    }));
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Selecionar escola...</option>
                  {schools.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} ({sc.province} · {sc.district})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Nome da Equipa *</label>
                  <input
                    required
                    value={teamForm.name || ''}
                    onChange={(e) => setTeamForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Sigla *</label>
                  <input
                    required
                    maxLength={6}
                    value={teamForm.shortName || ''}
                    onChange={(e) => setTeamForm((f) => ({ ...f, shortName: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Cor Principal</label>
                  <input
                    type="color"
                    value={teamForm.primaryColor || '#7C3AED'}
                    onChange={(e) => setTeamForm((f) => ({ ...f, primaryColor: e.target.value }))}
                    className="w-full h-9 border border-gray-300 rounded-lg px-1"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Responsável Técnico</label>
                  <input
                    value={teamForm.president || ''}
                    onChange={(e) => setTeamForm((f) => ({ ...f, president: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingTeam(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7C3AED] text-white rounded-lg font-bold"
                >
                  Guardar Equipa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* School Player Modal */}
      {editingPlayer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1A1A1A]">
                {editingPlayer.id ? 'Editar Jogador Escolar' : 'Registar Jogador Escolar'}
              </h3>
              <button onClick={() => setEditingPlayer(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSavePlayer} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-600 block mb-1">Nome do Aluno/Jogador *</label>
                <input
                  required
                  value={playerForm.name || ''}
                  onChange={(e) => setPlayerForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-gray-600 block mb-1">Equipa Escolar *</label>
                <select
                  required
                  value={playerForm.clubId || ''}
                  onChange={(e) => setPlayerForm((f) => ({ ...f, clubId: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Selecionar equipa...</option>
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.province} · {c.district})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Camisola</label>
                  <input
                    type="number"
                    value={playerForm.number ?? 10}
                    onChange={(e) =>
                      setPlayerForm((f) => ({ ...f, number: Number(e.target.value) }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Posição</label>
                  <select
                    value={playerForm.position || 'AVA'}
                    onChange={(e) =>
                      setPlayerForm((f) => ({
                        ...f,
                        position: e.target.value as Player['position'],
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="GR">GR</option>
                    <option value="DEF">DEF</option>
                    <option value="MED">MED</option>
                    <option value="AVA">AVA</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Idade</label>
                  <input
                    type="number"
                    value={playerForm.age ?? 16}
                    onChange={(e) =>
                      setPlayerForm((f) => ({ ...f, age: Number(e.target.value) }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingPlayer(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7C3AED] text-white rounded-lg font-bold"
                >
                  Guardar Jogador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inter-school Competition Modal */}
      {editingComp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-[#1A1A1A]">
                {editingComp.id ? 'Editar Competição Escolar' : 'Nova Competição entre Escolas'}
              </h3>
              <button onClick={() => setEditingComp(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveComp} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-600 block mb-1">Nome do Torneio *</label>
                <input
                  required
                  value={compForm.name || ''}
                  onChange={(e) => setCompForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Província *</label>
                  <select
                    value={compForm.province || 'Maputo Cidade'}
                    onChange={(e) => {
                      const prov = e.target.value;
                      setCompForm((f) => ({
                        ...f,
                        province: prov,
                        district: MOZAMBIQUE_DISTRICTS[prov]?.[0] || '',
                      }));
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                  >
                    {TERRITORIAL_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-600 block mb-1">Distrito</label>
                  <select
                    value={compForm.district || ''}
                    onChange={(e) => setCompForm((f) => ({ ...f, district: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="">Toda a Província</option>
                    {(MOZAMBIQUE_DISTRICTS[compForm.province || 'Maputo Cidade'] || []).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-gray-600 block mb-1">
                  Equipas Escolares Participantes ({compForm.clubIds?.length || 0})
                </label>
                <div className="max-h-36 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
                  {clubs.map((tm) => {
                    const checked = (compForm.clubIds || []).includes(tm.id);
                    return (
                      <label key={tm.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setCompForm((f) => ({
                              ...f,
                              clubIds: e.target.checked
                                ? [...(f.clubIds || []), tm.id]
                                : (f.clubIds || []).filter((id) => id !== tm.id),
                            }))
                          }
                        />
                        <span>
                          {tm.name} ({tm.province} · {tm.district})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingComp(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7C3AED] text-white rounded-lg font-bold"
                >
                  Guardar Competição
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
