import {
  AfricanLanguage,
  Competition,
  MediaItem,
  NewsArticle,
  PollItem,
  SystemNotification,
} from '../types';
import { CURRENT_SEASON } from './football';

type NonPtLang = Exclude<AfricanLanguage, 'pt'>;

interface NewsTranslation {
  title: string;
  summary: string;
  content: string;
  author?: string;
}

const NEWS_I18N: Record<string, Record<NonPtLang, NewsTranslation>> = {
  'news-1': {
    en: {
      title: `MOÇAMBOLA ${CURRENT_SEASON}: Opening Matchday kicks off in Maputo, Songo, Matola and Beira`,
      summary:
        `The new ${CURRENT_SEASON} season is underway with 26 official matchdays and live nationwide coverage.`,
      content: `Moçambola ${CURRENT_SEASON} kicked off for the 2027 New Year with a renewed 26-round calendar across the country. Costa do Sol, Associação Black Bulls, União Desportiva do Songo and Ferroviário de Maputo open the race for the national title.\n\nAt the Tchumene Complex and Costa do Sol pitch, fans filled the stands early to watch the opening goals of the ${CURRENT_SEASON} season. The Women's League, 2nd Division, Mozambique Cup and provincial, district and school leagues also activated their full calendars.\n\nThe Mozambican Football League highlighted the integrated match calendar and real-time statistical coverage via the official portal.`,
      author: 'Moçambola Editorial',
    },
    fr: {
      title: `MOÇAMBOLA ${CURRENT_SEASON} : La journée inaugurale démarre à Maputo, Songo, Matola et Beira`,
      summary:
        `La nouvelle saison ${CURRENT_SEASON} démarre avec 26 journées officielles et une couverture en direct dans tout le pays.`,
      content: `Le Moçambola ${CURRENT_SEASON} a donné le coup d'envoi de la nouvelle année 2027 avec un calendrier renouvelé de 26 journées à travers le pays. Costa do Sol, Associação Black Bulls, União Desportiva do Songo et Ferroviário de Maputo lancent la course au titre national.\n\nAu Complexe de Tchumene et au terrain du Costa do Sol, les supporters ont rempli les tribunes dès l'ouverture de la saison ${CURRENT_SEASON}. La Ligue Féminine, la 2e Division, la Coupe du Mozambique et les championnats provinciaux, de district et scolaires ont également activé leurs nouveaux calendriers.`,
      author: 'Rédaction Moçambola',
    },
    ar: {
      title: `موكامبولا ${CURRENT_SEASON}: الجولة الافتتاحية تنطلق في مابوتو وسونغو وماتولا وبيرا`,
      summary:
        `الموسم الجديد ${CURRENT_SEASON} ينطلق بـ 26 جولة رسمية وبث مباشر في جميع أنحاء البلاد.`,
      content: `انطلق دوري موكامبولا ${CURRENT_SEASON} مع بداية عام 2027 بجدول متجدد من 26 جولة في جميع أنحاء البلاد. ويفتتح كل من كوستا دو سول وبلاك بولز ويو دي سونغو وفيروفياريو دي مابوتو سباق اللقب الوطني.\n\nكما انطلقت البطولات النسائية والدرجة الثانية وكأس موزمبيق والدوريات الإقليمية والمحلية والمدرسية بجداولها الكاملة.`,
      author: 'تحرير موكامبولا',
    },
    sw: {
      title: `MOÇAMBOLA ${CURRENT_SEASON}: Raundi ya Ufunguzi yaanza Maputo, Songo, Matola na Beira`,
      summary:
        `Msimu mpya wa ${CURRENT_SEASON} unaanza kwa raundi 26 rasmi na matangazo ya moja kwa moja kote nchini.`,
      content: `Ligi ya Moçambola ${CURRENT_SEASON} imeanza rasmi mwaka mpya wa 2027 ikiwa na ratiba mpya ya raundi 26 kote nchini. Costa do Sol, Associação Black Bulls, União Desportiva do Songo na Ferroviário de Maputo zinaanza mbio za ubingwa wa taifa.\n\nLigi ya Wanawake, Daraja la Pili, Kombe la Msumbiji na ligi za mikoa, wilaya na shule pia zimeanza ratiba zake mpya.`,
      author: 'Wahifadhi Habari Moçambola',
    },
  },
  'news-2': {
    en: {
      title: `Mozambique Cup ${CURRENT_SEASON}: Draw sets new Quarter-Final ties`,
      summary:
        'Black Bulls vs Ferroviário da Beira and Costa do Sol vs Ferroviário de Nampula headline the new edition.',
      content: `The quarter-final pairings for the Mozambique Cup ${CURRENT_SEASON} are confirmed. Associação Black Bulls host Ferroviário da Beira in January's opener, while Costa do Sol face Ferroviário de Nampula at Matchiki-Tchiki.\n\nUD Songo meet Baía de Pemba and Ferroviário de Maputo take on Liga Desportiva de Maputo at Machava.`,
    },
    fr: {
      title: `Coupe du Mozambique ${CURRENT_SEASON} : Le tirage fixe les quarts de finale`,
      summary:
        'Black Bulls vs Ferroviário da Beira et Costa do Sol vs Ferroviário de Nampula lancent la nouvelle édition.',
      content: `Les affiches des quarts de finale de la Coupe du Mozambique ${CURRENT_SEASON} sont connues. Associação Black Bulls reçoit Ferroviário da Beira en janvier, tandis que Costa do Sol affronte Ferroviário de Nampula.\n\nUD Songo défie Baía de Pemba et Ferroviário de Maputo retrouve la Liga Desportiva de Maputo à la Machava.`,
    },
    ar: {
      title: `كأس موزمبيق ${CURRENT_SEASON}: القرعة تحدد مواجهات ربع النهائي الجديدة`,
      summary:
        'بلاك بولز ضد فيروفياريو بيرا وكوستا دو سول ضد فيروفياريو نامبولا في صدارة مواجهات النسخة الجديدة.',
      content: `تم تحديد مواجهات ربع نهائي كأس موزمبيق ${CURRENT_SEASON}، حيث يستضيف بلاك بولز فريق فيروفياريو بيرا بينما يلتقي كوستا دو سول مع فيروفياريو نامبولا.`,
    },
    sw: {
      title: `Kombe la Msumbiji ${CURRENT_SEASON}: Droo yaweka mechi mpya za Robo Fainali`,
      summary:
        'Black Bulls vs Ferroviário da Beira na Costa do Sol vs Ferroviário de Nampula zafungua mashindano mapya.',
      content: `Mechi za robo fainali za Kombe la Msumbiji ${CURRENT_SEASON} zimethibitishwa. Associação Black Bulls inaikaribisha Ferroviário da Beira huku Costa do Sol ikikabiliana na Ferroviário de Nampula.`,
    },
  },
  'news-3': {
    en: {
      title: `FMF Statement: Certification of calendars and stadiums for the ${CURRENT_SEASON} season`,
      summary:
        'Technical inspections cover national, provincial and district venues for the 2027 kick-off.',
      content: `The Mozambican Football Federation informs all affiliated clubs and provincial associations that the new ${CURRENT_SEASON} calendars have been approved and published across all categories.\n\nCoaching staffs and match delegates can now consult official fixtures and submit reports directly via the MOÇAMBOLA platform.`,
      author: 'FMF General Secretariat',
    },
    fr: {
      title: `Communiqué FMF : Homologation des calendriers et stades pour la saison ${CURRENT_SEASON}`,
      summary:
        'Les inspections techniques couvrent les enceintes nationales, provinciales et de district pour 2027.',
      content: `La Fédération Mozambicaine de Football informe tous les clubs affiliés et associations provinciales que les nouveaux calendriers ${CURRENT_SEASON} sont homologués et publiés dans toutes les catégories.\n\nLes staffs techniques et délégués peuvent consulter les affiches officielles directement sur la plateforme MOÇAMBOLA.`,
      author: 'Secrétariat Général FMF',
    },
    ar: {
      title: `بيان الاتحاد الموزمبيقي: اعتماد الجداول والملاعب لموسم ${CURRENT_SEASON}`,
      summary:
        'المعاينات الفنية تشمل الملاعب الوطنية والإقليمية والمحلية لانطلاقة عام 2027.',
      content: `يُعلم الاتحاد الموزمبيقي لكرة القدم جميع الأندية والاتحادات الإقليمية باعتماد الجداول الجديدة لموسم ${CURRENT_SEASON} في جميع الفئات.`,
      author: 'الأمانة العامة للاتحاد',
    },
    sw: {
      title: `Taarifa ya FMF: Uidhinishaji wa ratiba na viwanja kwa msimu wa ${CURRENT_SEASON}`,
      summary:
        'Ukaguzi wa kiufundi unahusisha viwanja vya taifa, mikoa na wilaya kwa ufunguzi wa 2027.',
      content: `Shirikisho la Soka la Msumbiji linazijulisha klabu zote wanachama kuwa ratiba mpya za msimu wa ${CURRENT_SEASON} zimeidhinishwa na kuchapishwa katika kategoria zote.`,
      author: 'Sekretarieti Kuu ya FMF',
    },
  },
  'news-4': {
    en: {
      title: `Women’s League ${CURRENT_SEASON}: Costa do Sol and Black Bulls open the new season`,
      summary:
        'The National Women’s Championship kicks off 10 official rounds alongside Women’s NBL.',
      content: `The National Women's Championship ${CURRENT_SEASON} kicked off today in fine style. Costa do Sol Women, led by Cidália Cuta, face Black Bulls Women on the opening matchday of the 10-round schedule.`,
    },
    fr: {
      title: `Ligue Féminine ${CURRENT_SEASON} : Costa do Sol et Black Bulls lancent la nouvelle saison`,
      summary:
        'Le Championnat National Féminin entame ses 10 journées officielles.',
      content: `Le Championnat National Féminin ${CURRENT_SEASON} a démarré aujourd'hui avec un grand duel entre Costa do Sol Féminin, emmené par Cidália Cuta, et Black Bulls Féminin lors de la 1re journée.`,
    },
    ar: {
      title: `دوري السيدات ${CURRENT_SEASON}: كوستا دو سول وبلاك بولز يفتتحان الموسم الجديد`,
      summary:
        'انطلاق البطولة الوطنية للسيدات من 10 جولات رسمية.',
      content: `انطلقت البطولة الوطنية للسيدات ${CURRENT_SEASON} اليوم بمواجهة قوية بين كوستا دو سول للسيدات وبلاك بولز للسيدات في الجولة الافتتاحية.`,
    },
    sw: {
      title: `Ligi ya Wanawake ${CURRENT_SEASON}: Costa do Sol na Black Bulls zafungua msimu mpya`,
      summary:
        'Ligi Kuu ya Taifa ya Wanawake inaanza raundi 10 rasmi.',
      content: `Ligi Kuu ya Taifa ya Wanawake ${CURRENT_SEASON} imeanza leo kwa mchezo mkali kati ya Costa do Sol Wanawake na Black Bulls Wanawake katika raundi ya kwanza.`,
    },
  },
  'news-5': {
    en: {
      title: `Transfer Window ${CURRENT_SEASON}: Stélio Ernesto and Pablo Bechardas await clearance`,
      summary:
        'Early 2027 registration window sees Moçambola clubs reinforce squads ahead of opening rounds.',
      content: `The ${CURRENT_SEASON} registration window remains active. The LMF transfer committee received new files for Stélio Ernesto (Baía de Pemba → UD Songo) and Pablo Bechardas (Ferroviário de Nacala → Ferroviário de Nampula).\n\nBoth files are under review in the Transfers module.`,
    },
    fr: {
      title: `Mercato ${CURRENT_SEASON} : Stélio Ernesto et Pablo Bechardas attendent la validation`,
      summary:
        'La fenêtre d’inscription du début 2027 anime les clubs du Moçambola.',
      content: `La fenêtre d’inscription pour la saison ${CURRENT_SEASON} reste active. La commission des transferts de la LMF a reçu les dossiers de Stélio Ernesto (Baía de Pemba → UD Songo) et Pablo Bechardas (Ferroviário de Nacala → Ferroviário de Nampula).`,
    },
    ar: {
      title: `سوق الانتقالات ${CURRENT_SEASON}: ستيليو إرنستو وبابلو بيشارداس بانتظار الاعتماد`,
      summary:
        'فترة التسجيل مطلع 2027 تشهد نشاطًا لأندية موكامبولا.',
      content: `تستمر فترة التسجيل لموسم ${CURRENT_SEASON} بنشاط ملحوظ، مع ملفين قيد المراجعة لكل من ستيليو إرنستو وبابلو بيشارداس.`,
    },
    sw: {
      title: `Dirisha la Usajili ${CURRENT_SEASON}: Stélio Ernesto na Pablo Bechardas wasubiri idhini`,
      summary:
        'Dirisha la usajili la mwanzo wa 2027 lachangamsha klabu za Moçambola.',
      content: `Dirisha la usajili la msimu wa ${CURRENT_SEASON} linaendelea. Kamati ya uhamisho ya LMF imepokea maombi ya Stélio Ernesto (Baía de Pemba → UD Songo) na Pablo Bechardas (Ferroviário de Nacala → Ferroviário de Nampula).`,
    },
  },
  'news-6': {
    en: {
      title: `National U-20 ${CURRENT_SEASON}: 7-round calendar launches with focus on new talent`,
      summary:
        `Youth academies bring attacking football and feed senior squads for Moçambola ${CURRENT_SEASON}.`,
      content: `The National U-20 Championship ${CURRENT_SEASON} kicks off this weekend with 7 official rounds scheduled, advancing the FMF Technical and Development Directorate pathway for young Mozambican talents.`,
      author: 'Moçambola Editorial',
    },
    fr: {
      title: `National U-20 ${CURRENT_SEASON} : Calendrier de 7 journées axé sur les jeunes talents`,
      summary:
        `Les centres de formation alimentent les équipes premières du Moçambola ${CURRENT_SEASON}.`,
      content: `Le Championnat National U-20 ${CURRENT_SEASON} démarre ce week-end avec un calendrier officiel de 7 journées, poursuivant la stratégie de formation de la FMF.`,
      author: 'Rédaction Moçambola',
    },
    ar: {
      title: `بطولة تحت 20 سنة ${CURRENT_SEASON}: انطلاق جدول من 7 جولات لاكتشاف المواهب`,
      summary:
        `أكاديميات الشباب تدعم أندية موكامبولا ${CURRENT_SEASON}.`,
      content: `تنطلق البطولة الوطنية تحت 20 سنة ${CURRENT_SEASON} نهاية هذا الأسبوع بجدول رسمي من 7 جولات.`,
      author: 'تحرير موكامبولا',
    },
    sw: {
      title: `Taifa U-20 ${CURRENT_SEASON}: Ratiba ya raundi 7 yaanza ikiangazia vipaji vipya`,
      summary:
        `Vituo vya vijana vyalisha vikosi vikuu vya Moçambola ${CURRENT_SEASON}.`,
      content: `Ligi ya Taifa ya U-20 ${CURRENT_SEASON} inaanza wikendi hii ikiwa na raundi 7 rasmi zilizopangwa.`,
      author: 'Wahifadhi Habari Moçambola',
    },
  },
  'news-caf-1': {
    en: {
      title: 'CAF Champions League: 16 clubs split across 4 groups in race for continental trophy',
      summary:
        'Al Ahly, Mamelodi Sundowns, Petro de Luanda, TP Mazembe and Mozambican champions Black Bulls headline the continental edition.',
      content: `The CAF Champions League group stage brings together 16 African champion clubs across four competitive groups playing home and away.\n\nMozambique's representatives Associação Black Bulls compete in Group A against African giants Al Ahly of Egypt, Mamelodi Sundowns of South Africa and Young Africans of Tanzania.`,
      author: 'CAF / Moçambola Desk',
    },
    fr: {
      title: 'Ligue des Champions CAF : 16 clubs répartis en 4 groupes dans la course au trophée continental',
      summary:
        'Al Ahly, Mamelodi Sundowns, Petro de Luanda, TP Mazembe et le représentant mozambicain Black Bulls à l’affiche.',
      content: `La phase de groupes de la Ligue des Champions de la CAF réunit les 16 clubs champions africains répartis en quatre groupes disputés en matchs aller-retour.\n\nLe représentant mozambicain Associação Black Bulls évolue dans le Groupe A face à des géants comme Al Ahly d'Égypte, Mamelodi Sundowns d'Afrique du Sud et Young Africans de Tanzanie.`,
      author: 'Rédaction CAF / Moçambola',
    },
    ar: {
      title: 'دوري أبطال أفريقيا: 16 ناديًا في 4 مجموعات تتنافس على اللقب القاري',
      summary:
        'الأهلي وماميلودي صنداونز وبترو دي لواندا وتي بي مازيمبي وممثل موزمبيق بلاك بولز يتصدرون المشهد القاري.',
      content: `يجمع دور المجموعات لدوري أبطال أفريقيا أبرز 16 ناديًا بطلًا في القارة ضمن أربع مجموعات بنظام الذهاب والإياب.\n\nويخوض ممثل موزمبيق نادي بلاك بولز منافسات المجموعة الأولى أمام أندية عريقة مثل الأهلي المصري وماميلودي صنداونز الجنوب أفريقي ويانغ أفريكانز التنزاني.`,
      author: 'تحرير الكاف / موكامبولا',
    },
    sw: {
      title: 'Ligi ya Mabingwa CAF: Klabu 16 katika makundi 4 zasaka taji la bara la Afrika',
      summary:
        'Al Ahly, Mamelodi Sundowns, Petro de Luanda, TP Mazembe na wawakilishi wa Msumbiji Black Bulls waongoza mashindano.',
      content: `Hatua ya makundi ya Ligi ya Mabingwa CAF inakutanisha mabingwa 16 wa soka barani Afrika katika makundi manne kwa mfumo wa nyumbani na ugenini.\n\nMwakilishi wa Msumbiji Associação Black Bulls anacheza Kundi A dhidi ya vigogo Al Ahly ya Misri, Mamelodi Sundowns ya Afrika Kusini na Young Africans ya Tanzania.`,
      author: 'Dawati la CAF / Moçambola',
    },
  },
  'news-caf-2': {
    en: {
      title: 'Black Bulls win on debut and draw with Sundowns at Zimpeto National Stadium',
      summary:
        'Mozambican champions keep the Group A dream alive with an inspiring display in front of home fans in Maputo.',
      content: `On a memorable afternoon at Zimpeto National Stadium, Associação Black Bulls earned a priceless point against continental heavyweights Mamelodi Sundowns.\n\nAfter eliminating Red Arrows of Zambia in the preliminary round, the Matola side reaffirmed the steady rise of Mozambican club football in CAF competitions.`,
    },
    fr: {
      title: 'Black Bulls s’impose pour ses débuts et tient tête aux Sundowns au stade national du Zimpeto',
      summary:
        'Le champion mozambicain entretient l’espoir dans le Groupe A grâce à une grande prestation devant son public à Maputo.',
      content: `Lors d'un après-midi mémorable au Stade National du Zimpeto, l'Associação Black Bulls a décroché un point précieux face aux redoutables Mamelodi Sundowns.\n\nAprès avoir éliminé les Red Arrows de Zambie au tour préliminaire, le club de Matola confirme la progression du football mozambicain sur la scène CAF.`,
    },
    ar: {
      title: 'بلاك بولز يفوز في الظهور الأول ويتعادل مع صنداونز في ملعب زيمبيتو الوطني',
      summary:
        'بطل موزمبيق يحافظ على حظوظه في المجموعة الأولى بأداء رائع أمام جماهيره في مابوتو.',
      content: `في أمسية لا تُنسى بملعب زيمبيتو الوطني، انتزع نادي بلاك بولز نقطة ثمينة أمام ماميلودي صنداونز القوي.\n\nوبعد تجاوز فريق ريد أروز الزامبي في الدور التمهيدي، يؤكد ممثل ماتولا التطور المستمر لكرة القدم الموزمبيقية في بطولات الكاف.`,
    },
    sw: {
      title: 'Black Bulls yashinda mechi ya kwanza na kutoa sare na Sundowns Uwanja wa Zimpeto',
      summary:
        'Mabingwa wa Msumbiji waendeleza ndoto Kundi A kwa kiwango bora mbele ya mashabiki mjini Maputo.',
      content: `Katika alasiri ya kukumbukwa kwenye Uwanja wa Taifa wa Zimpeto, Associação Black Bulls ilipata pointi muhimu dhidi ya vigogo Mamelodi Sundowns.\n\nBaada ya kuwaondoa Red Arrows ya Zambia katika hatua ya awali, klabu hiyo ya Matola inathibitisha maendeleo ya soka la Msumbiji kwenye mashindano ya CAF.`,
    },
  },
  'news-caf-3': {
    en: {
      title: 'Petro de Luanda and Espérance de Tunis lead their groups after two African matchdays',
      summary:
        'Angolan and Tunisian powerhouses post convincing wins and emerge as strong quarter-final contenders.',
      content: `With Tiago Azulão shining in Petro's attack and Yan Sasse decisive in Radès, Petro de Luanda and Espérance Tunis set the pace in Group B of the CAF Champions League.`,
      author: 'Continental Correspondent',
    },
    fr: {
      title: 'Petro de Luanda et l’Espérance de Tunis en tête après deux journées africaines',
      summary:
        'Les formations angolaise et tunisienne enchaînent les victoires convaincantes et se placent pour les quarts de finale.',
      content: `Avec un Tiago Azulão brillant en attaque et un Yan Sasse décisif à Radès, Petro de Luanda et l'Espérance Tunis dominent le Groupe B de la Ligue des Champions de la CAF.`,
      author: 'Correspondant Continental',
    },
    ar: {
      title: 'بترو دي لواندا والترجي التونسي يتصدران بعد جولتين في دوري الأبطال',
      summary:
        'يحقق الفريقان الأنغولي والتونسي انتصارات مقنعة ويبرزان كأقوى المرشحين لربع النهائي.',
      content: `بفضل تألق تياغو أزولاو في هجوم بترو وحسم يان ساسي في رادس، يتصدر بترو دي لواندا والترجي التونسي منافسات المجموعة الثانية في دوري أبطال أفريقيا.`,
      author: 'المراسل القاري',
    },
    sw: {
      title: 'Petro de Luanda na Espérance de Tunis zaongoza makundi yao baada ya raundi mbili',
      summary:
        'Vigogo wa Angola na Tunisia wapata ushindi mnono na kujiweka katika nafasi nzuri ya robo fainali.',
      content: `Kupitia kiwango bora cha Tiago Azulão katika safu ya ushambuliaji na Yan Sasse akiwa mwiba mjini Radès, Petro de Luanda na Espérance Tunis wanaongoza Kundi B la Ligi ya Mabingwa CAF.`,
      author: 'Mwandishi wa Bara',
    },
  },
};

interface MediaTranslation {
  title: string;
  description: string;
  duration?: string;
}

const MEDIA_I18N: Record<string, Record<NonPtLang, MediaTranslation>> = {
  'med-1': {
    en: {
      title: `Mozambique Cup ${CURRENT_SEASON} Preview: Quarter-Final Ties`,
      description: 'Full breakdown of the four new January Quarter-Final clashes.',
    },
    fr: {
      title: `Aperçu Coupe du Mozambique ${CURRENT_SEASON} : Les Quarts de Finale`,
      description: 'Analyse complète des quatre nouvelles affiches de janvier.',
    },
    ar: {
      title: `تقديم كأس موزمبيق ${CURRENT_SEASON}: مواجهات ربع النهائي`,
      description: 'تحليل شامل لمواجهات ربع النهائي الجديدة في يناير.',
    },
    sw: {
      title: `Maandalizi Kombe la Msumbiji ${CURRENT_SEASON}: Robo Fainali`,
      description: 'Uchambuzi wa mechi nne mpya za Januari za robo fainali.',
    },
  },
  'med-2': {
    en: {
      title: `Moçambola ${CURRENT_SEASON} Kick-Off: First Goals of Matchday 1`,
      description: 'Official selection of the top moments from the opening matchday.',
    },
    fr: {
      title: `Coup d’envoi du Moçambola ${CURRENT_SEASON} : Les premiers buts`,
      description: 'Sélection officielle des meilleurs moments de la journée inaugurale.',
    },
    ar: {
      title: `انطلاقة موكامبولا ${CURRENT_SEASON}: الأهداف الأولى للجولة الافتتاحية`,
      description: 'الاختيار الرسمي لأبرز لحظات الجولة الافتتاحية.',
    },
    sw: {
      title: `Ufunguzi wa Moçambola ${CURRENT_SEASON}: Mabao ya Kwanza`,
      description: 'Uteuzi rasmi wa matukio bora ya raundi ya ufunguzi.',
    },
  },
  'med-3': {
    en: {
      title: `Gallery ${CURRENT_SEASON}: New Year celebrations & football at Machava Stadium`,
      description: 'The finest shots of fans, choreography and key moments in Maputo.',
      duration: '24 photos',
    },
    fr: {
      title: `Galerie ${CURRENT_SEASON} : Nouvel An et football au Stade de la Machava`,
      description: 'Les plus belles images des supporters et actions clés à Maputo.',
      duration: '24 photos',
    },
    ar: {
      title: `معرض الصور ${CURRENT_SEASON}: احتفالات العام الجديد في ملعب ماتشافا`,
      description: 'أفضل لقطات الجماهير واللقطات الحاسمة في مابوتو.',
      duration: '24 صورة',
    },
    sw: {
      title: `Matunzio ${CURRENT_SEASON}: Sherehe za Mwaka Mpya Uwanja wa Machava`,
      description: 'Picha bora za mashabiki na matukio muhimu Maputo.',
      duration: 'Picha 24',
    },
  },
  'med-4': {
    en: {
      title: `Exclusive Interview: Cidália Cuta previews Women’s League ${CURRENT_SEASON}`,
      description: 'The Costa do Sol forward discusses the opening of the Women’s League and season goals.',
    },
    fr: {
      title: `Interview exclusive : Cidália Cuta évoque la saison féminine ${CURRENT_SEASON}`,
      description: 'L’attaquante de Costa do Sol analyse le lancement de la Ligue Féminine.',
    },
    ar: {
      title: `مقابلة حصرية: سيداليا كوتا تتحدث عن دوري السيدات ${CURRENT_SEASON}`,
      description: 'مهاجمة كوستا دو سول تحلل انطلاقة دوري السيدات وأهداف الموسم.',
    },
    sw: {
      title: `Mahojiano Maalum: Cidália Cuta azungumzia Ligi ya Wanawake ${CURRENT_SEASON}`,
      description: 'Mshambuliaji wa Costa do Sol anaeleza mwanzo wa Ligi ya Wanawake.',
    },
  },
  'med-5': {
    en: {
      title: `Opening Saves ${CURRENT_SEASON}: Goalkeepers shine on Matchday 1`,
      description: 'The most spectacular stops by Mozambican goalkeepers at the start of 2027.',
    },
    fr: {
      title: `Arrêts de l’ouverture ${CURRENT_SEASON} : Les gardiens brillent dès la 1re journée`,
      description: 'Les interventions les plus spectaculaires des gardiens mozambicains.',
    },
    ar: {
      title: `تصديات الافتتاح ${CURRENT_SEASON}: تألق الحراس في الجولة الأولى`,
      description: 'أروع التصديات لحراس المرمى الموزمبيقيين مطلع 2027.',
    },
    sw: {
      title: `Uokoaji wa Ufunguzi ${CURRENT_SEASON}: Makipa wang’ara Raundi ya 1`,
      description: 'Hatua za kuvutia zaidi za makipa wa Msumbiji mwanzoni mwa 2027.',
    },
  },
};

interface CompTranslation {
  name: string;
  shortName: string;
  regulations: string;
}

const COMP_I18N: Record<string, Record<NonPtLang, CompTranslation>> = {
  'comp-mocambola-2026': {
    en: {
      name: `Moçambola ${CURRENT_SEASON}`,
      shortName: 'Moçambola',
      regulations:
        'First Division National Championship played by 16 clubs in a double round-robin (30 rounds). Top 2 qualify for CAF Champions League; 3rd & 4th for CAF Confederation Cup; bottom 3 are relegated.',
    },
    fr: {
      name: `Moçambola ${CURRENT_SEASON}`,
      shortName: 'Moçambola',
      regulations:
        'Championnat national de 1re division disputé par 16 clubs en matchs aller-retour (30 journées). Les 2 premiers se qualifient pour la Ligue des Champions CAF ; 3e et 4e pour la Coupe de la Confédération ; les 3 derniers descendent.',
    },
    ar: {
      name: `موكامبولا ${CURRENT_SEASON}`,
      shortName: 'موكامبولا',
      regulations:
        'بطولة الدوري الوطني الممتاز بمشاركة 16 ناديًا بنظام الذهاب والإياب (30 جولة). يتأهل الأول والثاني لدوري أبطال أفريقيا، والثالث والرابع لكأس الكونفدرالية، وتهبط الأندية الثلاثة الأخيرة.',
    },
    sw: {
      name: `Moçambola ${CURRENT_SEASON}`,
      shortName: 'Moçambola',
      regulations:
        'Ligi Kuu ya Taifa ikishirikisha klabu 16 kwa mfumo wa nyumbani na ugenini (raundi 30). Timu 2 za juu zinafuzu Ligi ya Mabingwa CAF; za 3 na 4 Kombe la Shirikisho; 3 za mwisho zinashuka daraja.',
    },
  },
  'comp-taca-2026': {
    en: {
      name: `Mozambique Cup ${CURRENT_SEASON}`,
      shortName: 'Mozambique Cup',
      regulations:
        'Mozambique’s premier knockout tournament played in single-leg ties up to the semi-finals. Extra time and penalties decide draws after 90 minutes.',
    },
    fr: {
      name: `Coupe du Mozambique ${CURRENT_SEASON}`,
      shortName: 'Coupe du Mozambique',
      regulations:
        'Compétition phare à élimination directe sur match simple jusqu’aux demi-finales. Prolongation et tirs au but en cas d’égalité après 90 minutes.',
    },
    ar: {
      name: `كأس موزمبيق ${CURRENT_SEASON}`,
      shortName: 'كأس موزمبيق',
      regulations:
        'البطولة الرئيسية للكأس بنظام خروج المغلوب من مباراة واحدة حتى نصف النهائي. يتم اللجوء إلى الأشواط الإضافية وركلات الترجيح في حال التعادل.',
    },
    sw: {
      name: `Kombe la Msumbiji ${CURRENT_SEASON}`,
      shortName: 'Kombe la Msumbiji',
      regulations:
        'Mashindano makubwa ya mtoano ya soka la Msumbiji yanayochezwa kwa mechi moja hadi nusu fainali. Muda wa nyongeza na penalti hutumika kukiwa na sare.',
    },
  },
  'comp-fem-2026': {
    en: {
      name: `National Women's Championship ${CURRENT_SEASON}`,
      shortName: "Women's League",
      regulations:
        'Premier national women’s football league featuring 6 finalist clubs in a double round-robin format. Champions represent Mozambique in COSAFA/CAF Women’s Champions League.',
    },
    fr: {
      name: `Championnat National Féminin ${CURRENT_SEASON}`,
      shortName: 'Ligue Féminine',
      regulations:
        'Principale compétition féminine nationale avec 6 clubs finalistes en championnat aller-retour. Le champion représente le Mozambique en Ligue des Champions Féminine COSAFA/CAF.',
    },
    ar: {
      name: `البطولة الوطنية للسيدات ${CURRENT_SEASON}`,
      shortName: 'دوري السيدات',
      regulations:
        'أبرز مسابقة نسائية وطنية بمشاركة 6 أندية بنظام الذهاب والإياب. يمثل البطل موزمبيق في دوري أبطال أفريقيا للسيدات.',
    },
    sw: {
      name: `Ligi Kuu ya Taifa Wanawake ${CURRENT_SEASON}`,
      shortName: 'Ligi ya Wanawake',
      regulations:
        'Mashindano makuu ya wanawake nchini yakishirikisha klabu 6 kwa mfumo wa nyumbani na ugenini. Bingwa anawakilisha Msumbiji katika Ligi ya Mabingwa Wanawake COSAFA/CAF.',
    },
  },
  'comp-sub20-2026': {
    en: {
      name: `National U-20 Championship ${CURRENT_SEASON}`,
      shortName: 'National U-20',
      regulations:
        'Official junior competition for players born in 2007 or later. Regional qualifiers followed by the national finals.',
    },
    fr: {
      name: `Championnat National U-20 ${CURRENT_SEASON}`,
      shortName: 'National U-20',
      regulations:
        'Compétition officielle junior pour les joueurs nés à partir de 2007. Qualifications régionales suivies de la phase finale nationale.',
    },
    ar: {
      name: `البطولة الوطنية تحت 20 سنة ${CURRENT_SEASON}`,
      shortName: 'تحت 20 سنة',
      regulations:
        'مسابقة رسمية للناشئين مواليد 2007 فما فوق، تبدأ بتصفيات إقليمية تليها النهائيات الوطنية.',
    },
    sw: {
      name: `Ligi ya Taifa U-20 ${CURRENT_SEASON}`,
      shortName: 'Taifa U-20',
      regulations:
        'Mashindano rasmi ya vijana waliozaliwa kuanzia mwaka 2007. Hatua ya mchujo wa kikanda ikifuatiwa na fainali za taifa.',
    },
  },
  'comp-prov-maputo': {
    en: {
      name: `Maputo City Provincial Championship ${CURRENT_SEASON}`,
      shortName: 'Maputo Prov.',
      regulations: 'Provincial league qualifying teams for the Southern Zone promotion playoffs to Moçambola.',
    },
    fr: {
      name: `Championnat Provincial de Maputo Ville ${CURRENT_SEASON}`,
      shortName: 'Prov. Maputo',
      regulations: 'Championnat provincial qualificatif pour la poule de montée au Moçambola Zone Sud.',
    },
    ar: {
      name: `بطولة إقليم مدينة مابوتو ${CURRENT_SEASON}`,
      shortName: 'إقليم مابوتو',
      regulations: 'دوري إقليمي مؤهل لملحق الصعود إلى دوري موكامبولا للمنطقة الجنوبية.',
    },
    sw: {
      name: `Ligi ya Mkoa wa Jiji la Maputo ${CURRENT_SEASON}`,
      shortName: 'Mkoa Maputo',
      regulations: 'Ligi ya mkoa ya kufuzu hatua ya mchujo wa kupanda daraja kwenda Moçambola Kanda ya Kusini.',
    },
  },
  'comp-prov-sofala': {
    en: {
      name: `Sofala Provincial Championship ${CURRENT_SEASON}`,
      shortName: 'Sofala Prov.',
      regulations: 'Provincial tournament organized by APF Sofala qualifying the winner for the Central Zone playoffs.',
    },
    fr: {
      name: `Championnat Provincial de Sofala ${CURRENT_SEASON}`,
      shortName: 'Prov. Sofala',
      regulations: 'Compétition provinciale organisée par l’APF Sofala qualifiant le vainqueur pour la Zone Centre.',
    },
    ar: {
      name: `بطولة إقليم سوفالا ${CURRENT_SEASON}`,
      shortName: 'إقليم سوفالا',
      regulations: 'بطولة إقليمية ينظمها اتحاد سوفالا يتأهل بطلها إلى تصفيات المنطقة الوسطى.',
    },
    sw: {
      name: `Ligi ya Mkoa wa Sofala ${CURRENT_SEASON}`,
      shortName: 'Mkoa Sofala',
      regulations: 'Mashindano ya mkoa yanayoandaliwa na APF Sofala ambapo bingwa anafuzu Kanda ya Kati.',
    },
  },
  'comp-dist-matola': {
    en: {
      name: `Matola District Championship ${CURRENT_SEASON}`,
      shortName: 'Matola Dist.',
      regulations: 'Senior district competition in Matola city. The champion promotes to the Maputo Provincial First Division.',
    },
    fr: {
      name: `Championnat de District de Matola ${CURRENT_SEASON}`,
      shortName: 'Dist. Matola',
      regulations: 'Compétition sénior de district de la ville de Matola. Le champion accède à la première division provinciale.',
    },
    ar: {
      name: `بطولة مقاطعة ماتولا ${CURRENT_SEASON}`,
      shortName: 'مقاطعة ماتولا',
      regulations: 'مسابقة محلية للدرجة الأولى في مدينة ماتولا، يصعد بطلها إلى الدرجة الإقليمية الممتازة.',
    },
    sw: {
      name: `Ligi ya Wilaya ya Matola ${CURRENT_SEASON}`,
      shortName: 'Wilaya Matola',
      regulations: 'Mashindano ya wakubwa ya wilaya ya jiji la Matola. Bingwa hupanda daraja la kwanza la mkoa wa Maputo.',
    },
  },
  'comp-sub17-nampula': {
    en: {
      name: 'Nampula U-17 Youth League',
      shortName: 'U-17 Nampula',
      regulations: 'U-17 youth development tournament focused on talent scouting in northern Mozambique.',
    },
    fr: {
      name: 'Ligue des Jeunes U-17 de Nampula',
      shortName: 'U-17 Nampula',
      regulations: 'Tournoi de formation des jeunes U-17 axé sur la détection de talents dans le nord du pays.',
    },
    ar: {
      name: 'دوري الناشئين تحت 17 سنة - نامبولا',
      shortName: 'تحت 17 نامبولا',
      regulations: 'بطولة تكوينية لاكتشاف المواهب الشابة في إقليم شمال موزمبيق.',
    },
    sw: {
      name: 'Ligi ya Vijana U-17 Nampula',
      shortName: 'U-17 Nampula',
      regulations: 'Mashindano ya kukuza vipaji vya vijana chini ya miaka 17 kaskazini mwa Msumbiji.',
    },
  },
  'comp-amador-beira': {
    en: {
      name: 'Beira Community Amateur League',
      shortName: 'Amateur Beira',
      regulations: 'Open community competition for neighborhood and recreational clubs in Beira.',
    },
    fr: {
      name: 'Ligue Communautaire Amateur de Beira',
      shortName: 'Amateur Beira',
      regulations: 'Compétition ouverte aux clubs de quartier et associations récréatives de la ville de Beira.',
    },
    ar: {
      name: 'دوري الهواة المجتمعي في بيرا',
      shortName: 'هواة بيرا',
      regulations: 'مسابقة مفتوحة لأندية الأحياء والجمعيات الرياضية في مدينة بيرا.',
    },
    sw: {
      name: 'Ligi ya Ridhaa ya Jamii Beira',
      shortName: 'Ridhaa Beira',
      regulations: 'Mashindano ya wazi kwa klabu za mitaani na vikundi vya michezo mjini Beira.',
    },
  },
  'comp-caf-2026': {
    en: {
      name: `African Football League ${CURRENT_SEASON} (CAF Champions)`,
      shortName: 'African League (CAF)',
      regulations:
        'Continental club competition bringing together domestic league champions selected by each African national federation for the group stage and title.',
    },
    fr: {
      name: `Ligue Africaine de Football ${CURRENT_SEASON} (CAF Champions)`,
      shortName: 'Ligue Africaine (CAF)',
      regulations:
        'Compétition continentale réunissant les clubs champions des championnats nationaux d’Afrique pour la phase de groupes et le titre africain.',
    },
    ar: {
      name: `الدوري الأفريقي لكرة القدم ${CURRENT_SEASON} (أبطال الكاف)`,
      shortName: 'الدوري الأفريقي (CAF)',
      regulations:
        'مسابقة قارية تجمع أبطال الدوريات المحلية في الدول الأفريقية للتنافس في دور المجموعات وعلى اللقب القاري.',
    },
    sw: {
      name: `Ligi ya Afrika ${CURRENT_SEASON} (Mabingwa CAF)`,
      shortName: 'Ligi ya Afrika (CAF)',
      regulations:
        'Mashindano ya bara la Afrika yanayokutanisha mabingwa wa ligi za ndani kutoka mataifa ya Afrika kuwania taji la bara.',
    },
  },
  'comp-torneio-indep': {
    en: {
      name: `Independence Special Tournament ${CURRENT_SEASON}`,
      shortName: 'Independence Cup',
      regulations: 'Invitational four-team commemorative tournament hosted at Zimpeto National Stadium.',
    },
    fr: {
      name: `Tournoi Spécial de l’Indépendance ${CURRENT_SEASON}`,
      shortName: 'Tournoi Indépendance',
      regulations: 'Tournoi commémoratif sur invitation de la FMF disputé au Stade National du Zimpeto.',
    },
    ar: {
      name: `بطولة الاستقلال الخاصة ${CURRENT_SEASON}`,
      shortName: 'بطولة الاستقلال',
      regulations: 'بطولة رباعية احتفالية بدعوة من الاتحاد الموزمبيقي تُقام في ملعب زيمبيتو الوطني.',
    },
    sw: {
      name: `Mashindano Maalum ya Uhuru ${CURRENT_SEASON}`,
      shortName: 'Kombe la Uhuru',
      regulations: 'Mashindano ya mwaliko ya timu nne yanayofanyika katika Uwanja wa Taifa wa Zimpeto.',
    },
  },
  'comp-basket-masc-2026': {
    en: {
      name: `National Basketball League (Men) ${CURRENT_SEASON}`,
      shortName: 'NBL Men',
      regulations: 'Men’s Senior National Basketball Championship uniting the top elite clubs across Mozambique.',
    },
    fr: {
      name: `Ligue Nationale de Basketball (Masculin) ${CURRENT_SEASON}`,
      shortName: 'LNB Masculin',
      regulations: 'Championnat national sénior masculin de basketball réunissant les meilleurs clubs du pays.',
    },
    ar: {
      name: `الدوري الوطني لكرة السلة (رجال) ${CURRENT_SEASON}`,
      shortName: 'سلة - رجال',
      regulations: 'البطولة الوطنية الممتازة لكرة السلة للرجال بمشاركة نخبة الأندية في البلاد.',
    },
    sw: {
      name: `Ligi ya Taifa ya Mpira wa Kikapu (Wanaume) ${CURRENT_SEASON}`,
      shortName: 'LNB Wanaume',
      regulations: 'Ligi Kuu ya Taifa ya Mpira wa Kikapu kwa wanaume inayokutanisha klabu bora nchini.',
    },
  },
  'comp-basket-fem-2026': {
    en: {
      name: `National Basketball Championship (Women) ${CURRENT_SEASON}`,
      shortName: 'NBL Women',
      regulations: 'Premier national women’s senior basketball league with African club championship qualification.',
    },
    fr: {
      name: `Championnat National de Basketball (Féminin) ${CURRENT_SEASON}`,
      shortName: 'LNB Féminin',
      regulations: 'Principale compétition nationale féminine de basketball qualificative pour les tournois africains de clubs.',
    },
    ar: {
      name: `البطولة الوطنية لكرة السلة (سيدات) ${CURRENT_SEASON}`,
      shortName: 'سلة - سيدات',
      regulations: 'أهم بطولة وطنية لكرة السلة للسيدات والمؤهلة لبطولة الأندية الأفريقية.',
    },
    sw: {
      name: `Ligi ya Taifa ya Mpira wa Kikapu (Wanawake) ${CURRENT_SEASON}`,
      shortName: 'LNB Wanawake',
      regulations: 'Mashindano makuu ya taifa ya mpira wa kikapu kwa wanawake yenye nafasi ya kufuzu mashindano ya Afrika.',
    },
  },
  'comp-futsal-nacional-2026': {
    en: {
      name: `National Futsal Championship ${CURRENT_SEASON}`,
      shortName: 'National Futsal',
      regulations: 'Official national indoor futsal competition featuring clubs from the South, Central and North zones.',
    },
    fr: {
      name: `Championnat National de Futsal ${CURRENT_SEASON}`,
      shortName: 'Futsal National',
      regulations: 'Compétition nationale officielle de futsal réunissant des clubs des zones Sud, Centre et Nord.',
    },
    ar: {
      name: `البطولة الوطنية لكرة الصالات ${CURRENT_SEASON}`,
      shortName: 'كرة الصالات',
      regulations: 'المسابقة الوطنية الرسمية لكرة الصالات بمشاركة أندية من المناطق الجنوبية والوسطى والشمالية.',
    },
    sw: {
      name: `Ligi ya Taifa ya Futsal ${CURRENT_SEASON}`,
      shortName: 'Futsal Taifa',
      regulations: 'Mashindano rasmi ya taifa ya soka la ukumbini yakijumuisha klabu za kanda ya Kusini, Kati na Kaskazini.',
    },
  },
};

const NOTIF_I18N: Record<string, Record<NonPtLang, { title: string; message: string }>> = {
  'notif-seed-1': {
    en: {
      title: "GOAL! Black Bulls 1–1 Mamelodi Sundowns (44')",
      message: 'Victor Junior equalized for Associação Black Bulls at Zimpeto National Stadium (CAF African League).',
    },
    fr: {
      title: "BUT ! Black Bulls 1–1 Mamelodi Sundowns (44')",
      message: 'Victor Junior a égalisé pour Associação Black Bulls au Stade National du Zimpeto (Ligue Africaine CAF).',
    },
    ar: {
      title: "هدف! بلاك بولز 1–1 ماميلودي صنداونز (44')",
      message: 'عادل فيكتور جونيور النتيجة لنادي بلاك بولز في ملعب زيمبيتو الوطني (الدوري الأفريقي CAF).',
    },
    sw: {
      title: "BAO! Black Bulls 1–1 Mamelodi Sundowns (44')",
      message: 'Victor Junior amesawazisha kwa Associação Black Bulls kwenye Uwanja wa Zimpeto (Ligi ya Afrika CAF).',
    },
  },
  'notif-seed-2': {
    en: {
      title: `Live: MOÇAMBOLA ${CURRENT_SEASON} Matchday 1 underway`,
      message: 'Opening matches live in Maputo and Matola with second-by-second updates in the Match Center.',
    },
    fr: {
      title: `En direct : la 1re journée du MOÇAMBOLA ${CURRENT_SEASON} est en cours`,
      message: 'Matchs inauguraux en direct à Maputo et Matola avec suivi seconde par seconde au Centre de Match.',
    },
    ar: {
      title: `مباشر: الجولة الافتتاحية من موكامبولا ${CURRENT_SEASON} جارية الآن`,
      message: 'مباريات الافتتاح مباشرة في مابوتو وماتولا مع تحديث لحظي في مركز المباريات.',
    },
    sw: {
      title: `Mubashara: Raundi ya 1 ya MOÇAMBOLA ${CURRENT_SEASON} inaendelea`,
      message: 'Mechi za ufunguzi moja kwa moja Maputo na Matola zikiwa na taarifa za papo kwa papo.',
    },
  },
  'notif-seed-3': {
    en: {
      title: `MOÇAMBOLA ${CURRENT_SEASON}: New 26-round calendar kicks off`,
      message: `All national, provincial, district and school competitions have started the ${CURRENT_SEASON} season.`,
    },
    fr: {
      title: `MOÇAMBOLA ${CURRENT_SEASON} : Nouveau calendrier de 26 journées en action`,
      message: `Toutes les compétitions nationales, provinciales, de district et scolaires ont lancé la saison ${CURRENT_SEASON}.`,
    },
    ar: {
      title: `موكامبولا ${CURRENT_SEASON}: انطلاق جدول الـ 26 جولة الجديد`,
      message: `انطلقت جميع المسابقات الوطنية والإقليمية والمحلية والمدرسية لموسم ${CURRENT_SEASON}.`,
    },
    sw: {
      title: `MOÇAMBOLA ${CURRENT_SEASON}: Ratiba mpya ya raundi 26 yaanza`,
      message: `Mashindano yote ya taifa, mikoa, wilaya na shule yameanza msimu wa ${CURRENT_SEASON}.`,
    },
  },
  'notif-seed-4': {
    en: {
      title: 'Transfers: Stélio Ernesto transfer underway',
      message: 'Deal between Baía de Pemba and UD Songo is awaiting official federation approval.',
    },
    fr: {
      title: 'Mercato : transfert de Stélio Ernesto en cours',
      message: 'Le mouvement entre Baía de Pemba et UD Songo attend la validation officielle.',
    },
    ar: {
      title: 'الانتقالات: صفقة ستيليو إرنستو قيد الإجراء',
      message: 'ينتظر الانتقال المسجل بين بايا دي بيمبا ويو دي سونغو الاعتماد الرسمي.',
    },
    sw: {
      title: 'Uhamisho: Usajili wa Stélio Ernesto unaendelea',
      message: 'Mchakato kati ya Baía de Pemba na UD Songo unasubiri idhini rasmi ya shirikisho.',
    },
  },
};

const POLL_I18N: Record<string, Record<NonPtLang, { question: string }>> = {
  'poll-1': {
    en: { question: `Who is the top title contender for MOÇAMBOLA ${CURRENT_SEASON}?` },
    fr: { question: `Qui est le principal favori au titre du MOÇAMBOLA ${CURRENT_SEASON} ?` },
    ar: { question: `من هو المرشح الأبرز للتتويج بلقب موكامبولا ${CURRENT_SEASON}؟` },
    sw: { question: `Nani ni mwaniaji mkuu wa ubingwa wa MOÇAMBOLA ${CURRENT_SEASON}?` },
  },
  'poll-2': {
    en: { question: `Who is the standout player on Opening Matchday (${CURRENT_SEASON})?` },
    fr: { question: `Quel est le meilleur joueur de la journée inaugurale (${CURRENT_SEASON}) ?` },
    ar: { question: `من هو أفضل لاعب في الجولة الافتتاحية (${CURRENT_SEASON})؟` },
    sw: { question: `Nani ni mchezaji bora wa Raundi ya Ufunguzi (${CURRENT_SEASON})?` },
  },
};

const SPONSOR_ROLE_I18N: Record<string, Record<AfricanLanguage, string>> = {
  'sp-lam': {
    pt: 'Transportadora Oficial',
    en: 'Official Airline',
    fr: 'Compagnie Aérienne Officielle',
    ar: 'الناقل الرسمي',
    sw: 'Shirika Rasmi la Ndege',
  },
  'sp-hcb': {
    pt: 'Energia & Orgulho Nacional',
    en: 'Energy & National Pride',
    fr: 'Énergie & Fierté Nationale',
    ar: 'الطاقة والفخر الوطني',
    sw: 'Nishati na Fahari ya Taifa',
  },
  'sp-cfm': {
    pt: 'Portos e Caminhos de Ferro',
    en: 'Ports & Railways',
    fr: 'Ports et Chemins de Fer',
    ar: 'الموانئ والسكك الحديدية',
    sw: 'Bandari na Reli',
  },
  'sp-movitel': {
    pt: 'Telecomunicações Oficiais',
    en: 'Official Telecommunications',
    fr: 'Télécommunications Officielles',
    ar: 'الاتصالات الرسمية',
    sw: 'Mawasiliano Rasmi',
  },
  'sp-vodacom': {
    pt: 'Patrocinador Principal',
    en: 'Main Sponsor',
    fr: 'Sponsor Principal',
    ar: 'الراعي الرئيسي',
    sw: 'Mdhamini Mkuu',
  },
  'sp-tmcel': {
    pt: 'Moçambique Telecom',
    en: 'Mozambique Telecom',
    fr: 'Mozambique Télécom',
    ar: 'موزمبيق للاتصالات',
    sw: 'Mawasiliano ya Msumbiji',
  },
  'sp-enh': {
    pt: 'Energia & Infra-estrutura',
    en: 'Energy & Infrastructure',
    fr: 'Énergie & Infrastructure',
    ar: 'الطاقة والبنية التحتية',
    sw: 'Nishati na Miundombinu',
  },
  'sp-edm': {
    pt: 'Energia & Iluminação Oficial',
    en: 'Energy & Official Lighting',
    fr: 'Énergie & Éclairage Officiel',
    ar: 'الطاقة والإضاءة الرسمية',
    sw: 'Nishati na Mwangaza Rasmi',
  },
};

const DYNAMIC_PHRASES: Record<string, Record<NonPtLang, string>> = {
  'Quartos de Final': {
    en: 'Quarter-Finals',
    fr: 'Quarts de Finale',
    ar: 'ربع النهائي',
    sw: 'Robo Fainali',
  },
  'Meias-Finais': {
    en: 'Semi-Finals',
    fr: 'Demi-Finales',
    ar: 'نصف النهائي',
    sw: 'Nusu Fainali',
  },
  Final: {
    en: 'Final',
    fr: 'Finale',
    ar: 'النهائي',
    sw: 'Fainali',
  },
  'Relva Natural': {
    en: 'Natural Grass',
    fr: 'Pelouse Naturelle',
    ar: 'عشب طبيعي',
    sw: 'Nyasi Asilia',
  },
  'Relva Sintética': {
    en: 'Artificial Turf',
    fr: 'Gazon Synthétique',
    ar: 'عشب صناعي',
    sw: 'Nyasi Bandia',
  },
  Empréstimo: {
    en: 'Loan',
    fr: 'Prêt',
    ar: 'إعارة',
    sw: 'Mkopo',
  },
  'Custo zero': {
    en: 'Free',
    fr: 'Gratuit',
    ar: 'مجاني',
    sw: 'Bila Malipo',
  },
  Direito: {
    en: 'Right',
    fr: 'Droit',
    ar: 'الأيمن',
    sw: 'Kulia',
  },
  Esquerdo: {
    en: 'Left',
    fr: 'Gauche',
    ar: 'الأيسر',
    sw: 'Kushoto',
  },
  Ambidestro: {
    en: 'Both',
    fr: 'Ambidextre',
    ar: 'كلتا القدمين',
    sw: 'Zote Mbili',
  },
  Nacional: {
    en: 'National',
    fr: 'National',
    ar: 'وطني',
    sw: 'Kitaifa',
  },
  Continental: {
    en: 'Continental',
    fr: 'Continental',
    ar: 'قاري',
    sw: 'Bara',
  },
  Sénior: {
    en: 'Senior',
    fr: 'Sénior',
    ar: 'كبار',
    sw: 'Wakubwa',
  },
};

export function localizeNewsArticle(article: NewsArticle, lang: AfricanLanguage): NewsArticle {
  if (lang === 'pt') return article;
  const tr = NEWS_I18N[article.id]?.[lang];
  if (!tr) return article;
  return {
    ...article,
    title: tr.title,
    summary: tr.summary,
    content: tr.content,
    author: tr.author || article.author,
  };
}

export function localizeMediaItem(item: MediaItem, lang: AfricanLanguage): MediaItem {
  if (lang === 'pt') return item;
  const tr = MEDIA_I18N[item.id]?.[lang];
  if (!tr) return item;
  return {
    ...item,
    title: tr.title,
    description: tr.description,
    duration: tr.duration || item.duration,
  };
}

export function localizeCompetition(comp: Competition, lang: AfricanLanguage): Competition {
  if (lang === 'pt') return comp;
  const tr = COMP_I18N[comp.id]?.[lang];
  if (!tr) {
    return {
      ...comp,
      province: DYNAMIC_PHRASES[comp.province]?.[lang] || comp.province,
    };
  }
  return {
    ...comp,
    name: comp.archived ? `${tr.name} (${comp.season})` : tr.name,
    shortName: tr.shortName,
    regulations: tr.regulations,
    province: DYNAMIC_PHRASES[comp.province]?.[lang] || comp.province,
  };
}

export function localizeNotification(n: SystemNotification, lang: AfricanLanguage): SystemNotification {
  if (lang === 'pt') return n;
  const tr = NOTIF_I18N[n.id]?.[lang];
  if (tr) {
    return { ...n, title: tr.title, message: tr.message };
  }
  // Translate common live match generated notifications
  if (n.title.startsWith("Intervalo (45'):")) {
    const rest = n.title.replace("Intervalo (45'):", '').trim();
    const map: Record<NonPtLang, { p: string; m: string }> = {
      en: { p: `Half-Time (45'): ${rest}`, m: 'Reached 45 minutes. Stay tuned for the second half.' },
      fr: { p: `Mi-temps (45') : ${rest}`, m: '45 minutes atteintes. Restez connecté pour la seconde période.' },
      ar: { p: `نهاية الشوط الأول (45'): ${rest}`, m: 'انتهت الدقائق الـ 45 الأولى. ترقبوا انطلاق الشوط الثاني.' },
      sw: { p: `Mapumziko (45'): ${rest}`, m: 'Dakika 45 zimetimia. Endelea kufuatilia kipindi cha pili.' },
    };
    return { ...n, title: map[lang].p, message: map[lang].m };
  }
  if (n.title.startsWith('Apito Final')) {
    const rest = n.title.replace(/^Apito Final\s*/, '').trim();
    const map: Record<NonPtLang, { p: string; m: string }> = {
      en: { p: `Full Time ${rest}`, m: 'Match ended! Standings and statistics updated in real time.' },
      fr: { p: `Fin du match ${rest}`, m: 'Match terminé ! Classement et statistiques mis à jour en temps réel.' },
      ar: { p: `نهاية المباراة ${rest}`, m: 'انتهت المباراة! تم تحديث الترتيب والإحصائيات مباشرة.' },
      sw: { p: `Mechi Imemalizika ${rest}`, m: 'Mechi imemalizika! Msimamo na takwimu zimesasishwa moja kwa moja.' },
    };
    return { ...n, title: map[lang].p, message: map[lang].m };
  }
  return n;
}

export function localizePoll(poll: PollItem, lang: AfricanLanguage): PollItem {
  if (lang === 'pt') return poll;
  const tr = POLL_I18N[poll.id]?.[lang];
  if (!tr) return poll;
  return { ...poll, question: tr.question };
}

export function localizeSponsorRole(sponsorId: string, lang: AfricanLanguage, fallback: string): string {
  return SPONSOR_ROLE_I18N[sponsorId]?.[lang] || fallback;
}

export function localizeDynamicText(text: string | undefined, lang: AfricanLanguage): string {
  if (!text) return '';
  if (lang === 'pt') return text;
  if (DYNAMIC_PHRASES[text]?.[lang]) return DYNAMIC_PHRASES[text][lang];
  // Handle "Grupo X - JY" -> Group / Groupe / المجموعة / Kundi
  const groupMatch = text.match(/^Grupo\s+([A-Z])\s*-\s*J(\d+)$/i);
  if (groupMatch) {
    const [, g, j] = groupMatch;
    const grpWord: Record<NonPtLang, string> = {
      en: `Group ${g} · MD${j}`,
      fr: `Groupe ${g} · J${j}`,
      ar: `المجموعة ${g} · ج${j}`,
      sw: `Kundi ${g} · R${j}`,
    };
    return grpWord[lang];
  }
  return text;
}
