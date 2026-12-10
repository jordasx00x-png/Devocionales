import type { DevotionalPlan } from '../types/devotional';
import { sanitizePlan } from '../utils/planLogic';

const rawSeedPlans = [
  {
    id: 'seed_salmos_quietud',
    ownerId: 'local',
    title: 'Siete mañanas en los Salmos de quietud',
    subtitle: 'Un recorrido exegético y contemplativo por los salmos de confianza frente al ruido interior',
    theme: 'Paz y confianza en los Salmos',
    focus: 'devocional',
    estimatedMinutes: 15,
    bibleVersion: 'Reina-Valera 1960',
    weeklySummary:
      'A lo largo de siete días recorreremos salmos de lamentación, peregrinaje y confianza para descubrir que la paz bíblica no consiste en huir del conflicto, sino en reordenar el corazón delante de quien gobierna la historia.',
    reminder: {
      enabled: true,
      time: '07:30',
      daysOfWeek: [1, 2, 3, 4, 5, 6, 0],
      customMessage: 'Toma quince minutos de quietud con el salmo de hoy.',
    },
    shareId: '',
    isLocalOnly: true,
    days: [
      {
        dayNumber: 1,
        dayLabel: 'Día 1',
        title: 'Soltar el cetro en medio del temblor',
        keyVerseRef: 'Salmos 46:10',
        keyVerseText: 'Estad quietos, y conoced que yo soy Dios; seré exaltado entre las naciones; enaltecido seré en la tierra.',
        passageRef: 'Salmo 46',
        passageContext:
          'Compuesto por los hijos de Coré, probablemente tras una liberación inesperada de Jerusalén frente a un asedio imperial (como el relato de Senaquerib en 2 Reyes 19). El verbo hebreo traducido como «estad quietos» (raphah) no significa simplemente guardar silencio en una sala tranquila: literalmente quiere decir «dejen caer las manos», «suelten el arma» o «aflojen el puño». Es una orden dirigida tanto a las naciones en guerra como al creyente agitado que intenta sostener su mundo con fuerza propia.',
        crossReferences: [
          'Éxodo 14:13-14 — Moisés exhorta al pueblo acorralado junto al mar a permanecer firme y ver la salvación del Señor.',
          'Isaías 30:15 — «En descanso y en reposo seréis salvos; en quietud y en confianza será vuestra fortaleza.»',
        ],
        reflection:
          'Solemos asociar la quietud espiritual con un escenario completamente despejado: una mañana sin pendientes urgentes, una taza caliente sobre la mesa y cero notificaciones en la pantalla. Sin embargo, el Salmo 46 no nace en un retiro silencioso sino en medio de catástrofes: terremotos geológicos, montes que se desploman estrepitosamente al corazón de los mares y reinos enteros que braman en conflicto. La paz que la Escritura propone no espera a que las circunstancias exteriores se ordenen para comenzar; es una roca inconmovible que se experimenta precisamente en el epicentro de la inestabilidad.\n\nEl núcleo poético y teológico del salmo descansa en el contraste entre el ruido ensordecedor del mundo visible y la quietud invisible de la presencia de Dios. Jerusalén, a diferencia de Nínive o Tebas, carecía de un gran río caudaloso que sirviera como foso defensivo o recurso natural inagotable. Sin embargo, el versículo 4 declara que «del río sus corrientes alegran la ciudad de Dios». La fortaleza del pueblo no provenía de una ventaja geográfica terrenal ni de alianzas militares, sino de una promesa viva: «Dios está en medio de ella; no será conmovida». La comunión con Dios proporciona un abastecimiento continuo de paz que ningún asedio enemigo puede cortar.\n\nEl recorrido del poema avanza hacia el versículo 9, donde el Señor se revela desarmando a los poderes beligerantes de este mundo: quiebra arcos, desmenuza lanzas y consume en el fuego los carros de combate. En el versículo 10 irrumpe finalmente la voz divina en primera persona con una orden rotunda: «Estad quietos, y conoced que yo soy Dios». El término hebreo raphah no es una simple invitación al silencio pasivo; es un imperativo militar que significa «dejad caer las manos», «aflojad los puños» o «soltad las armas». Dios confronta directamente nuestra forma favorita de lidiar con el temor: la hiperactividad ansiosa que busca anticipar cada riesgo y manipular cada desenlace.\n\nEn la cruz de Jesucristo, ese desarme de nuestras manos deja de ser una capitulación humillante para convertirse en victoria redentora. Aquel que gobierna las naciones y hace cesar las guerras no dudó en extender sus brazos vulnerables en el madero para cargar nuestras culpas y vencer a la muerte. Sabiendo que el Rey soberano entregó su vida por ti, ya no necesitas vivir a la defensiva ni sostener el peso del universo sobre tus hombros.\n\nHoy, obedecer el llamado de estar quietos significa identificar con valentía el área donde estás apretando los puños con angustia —un asunto laboral, una conversación familiar pendiente o una incertidumbre financiera— y soltar voluntariamente el cetro ante el Dios que reina para siempre.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: 'Según Salmos 46:1, ¿qué es Dios para su pueblo frente a las dificultades?',
            options: [
              'Un observador lejano que interviene solo al final',
              'Nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones',
              'Una muralla construida por el esfuerzo de los sacerdotes',
              'Un consuelo temporal mientras dura la noche',
            ],
            correctIndex: 1,
            explanation: 'Salmos 46:1 declara textualmente que Dios es nuestro amparo, fortaleza y pronto auxilio en las tribulaciones.',
          },
          {
            question: 'En Salmos 46:4-5, ¿qué alegra la ciudad de Dios y por qué no será conmovida?',
            options: [
              'Las corrientes de un río; porque Dios está en medio de ella',
              'El oro traído por las caravanas de Egipto',
              'La altura inexpugnable de sus torres de vigilancia',
              'La gran cantidad de soldados listos para la batalla',
            ],
            correctIndex: 0,
            explanation: 'El versículo 4 afirma que las corrientes del río alegran la ciudad de Dios, y el v. 5 añade que no será conmovida porque Dios está en medio de ella.',
          },
          {
            question: '¿Qué acciones soberanas realiza Dios sobre los instrumentos de guerra según Salmos 46:9?',
            options: [
              'Multiplica los ejércitos de las naciones para competir',
              'Hace cesar las guerras, quiebra el arco, corta la lanza y quema los carros en el fuego',
              'Permite que los imperios impongan sus propias condiciones de paz',
              'Exige armas nuevas antes de defender los muros',
            ],
            correctIndex: 1,
            explanation: 'Salmos 46:9 dice que Dios hace cesar las guerras hasta los fines de la tierra, quebrando arcos, cortando lanzas y quemando carros en el fuego.',
          },
          {
            question: '¿Qué mandato y qué promesa proclama Dios directamente en Salmos 46:10?',
            options: [
              'Luchar sin descanso; seré defendido por los sabios',
              'Huir hacia el desierto; edificaré un nuevo campamento',
              'Estad quietos, y conoced que yo soy Dios; seré exaltado entre las naciones y enaltecido en la tierra',
              'Guardar ofrendas secretas; recibiréis paz terrenal',
            ],
            correctIndex: 2,
            explanation: 'Salmos 46:10 contiene el mandato directo: «Estad quietos, y conoced que yo soy Dios; seré exaltado entre las naciones; enaltecido seré en la tierra».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿cuál es la raíz de la hiperactividad ansiosa y cómo nos libramos de ella en Cristo?',
            options: [
              'Proviene de la falta de descanso físico y se soluciona apagando el despertador',
              'Nace del intento de controlar cada batalla con fuerza propia, y se supera descansando en el Rey que cargó nuestra vulnerabilidad en la cruz',
              'Surge por no planificar metas a diez años plazo en una libreta',
              'Aparece cuando evitamos involucrarnos en proyectos difíciles',
            ],
            correctIndex: 1,
            explanation: 'La reflexión explica que el mandato de soltar el cetro confronta nuestra obsesión de hipercontrol, recordándonos que en Cristo es seguro rendir las armas.',
          },
        ],
        prayer:
          'Señor de los ejércitos y refugio nuestro, confieso que confundo la vigilancia con la ansiedad y el esfuerzo con el control. Desarma mis manos cansadas hoy y enséñame a descansar en tu fidelidad aunque el entorno siga en movimiento.',
        actionStep:
          'Antes de abrir mensajes o correo esta mañana, anota en una hoja la preocupación que más te pesa y deja el teléfono en otra habitación durante diez minutos de lectura pausada.',
        completed: false,
        highlighted: true,
        highlightTone: 'amber',
        personalNote: 'Recordatorio para los lunes de mucha carga.',
      },
      {
        dayNumber: 2,
        dayLabel: 'Día 2',
        title: 'El ritmo lento del Pastor que conoce la sed',
        keyVerseRef: 'Salmos 23:2-3',
        keyVerseText: 'En lugares de delicados pastos me hará descansar; junto a aguas de reposo me pastoreará. Confortará mi alma.',
        passageRef: 'Salmo 23',
        passageContext:
          'A diferencia de la pradera verde europea, el desierto de Judea donde pastoreaba David es terreno árido, de colinas rocosas y quebradas estrechas. Allí las ovejas no descansan por iniciativa propia si sienten hambre, temor o turbulencia en el agua. El término hebreo «confortará» (shuv) significa literalmente «hacer volver», «restaurar a su punto de origen». David escribe probablemente en la madurez de su vida, mirando hacia atrás tanto las llanuras tranquilas como los barrancos oscuros.',
        crossReferences: [
          'Ezequiel 34:11-16 — Dios promete buscar personalmente a sus ovejas dispersas y vendar a las perniquebradas.',
          'Juan 10:11-14 — Jesús asume este título como el Buen Pastor que conoce a las suyas por nombre y entrega su vida por ellas.',
        ],
        reflection:
          'Vivimos inmersos en una cultura que cuantifica el valor de una persona por su velocidad de respuesta, su capacidad multitarea y la acumulación febril de pendientes resueltos. Trágicamente, esa misma lógica productivista suele infiltrarse en nuestra vida espiritual: leemos la Escritura con prisa para tachar una meta en el calendario, o clamamos a Dios pidiendo fuerzas exclusivamente para correr más rápido hacia el siguiente agotamiento. Frente a ese frenesí, el Salmo 23 introduce una interrupción profunda y contracultural: el Pastor «me hará descansar» (v. 2), casi como quien frena con ternura y autoridad a una oveja obstinada que continuaría caminando hasta desfallecer.\n\nLa geografía de Judea dota a este salmo de un realismo sobrecogedor. El desierto donde David pastoreó en su juventud es un terreno árido, escarpado y pedregoso, donde el alimento no abunda por doquier ni el agua fluye mansamente en cada esquina. El salmista observa con precisión que las aguas a las que Dios guía son «aguas de reposo» (menujot): corrientes mansas y estanques tranquilos donde una oveja pesada, cargada de lana empapable, no teme resbalar ni ahogarse. Dios no improvisa nuestro itinerario ni nos expone a caudales violentos; conoce íntimamente nuestra constitución frágil y adapta su paso al ritmo que el alma puede procesar.\n\nEn el versículo 3, David afirma que el Pastor «confortará mi alma» y lo guiará por «sendas de justicia por amor de su nombre». El verbo hebreo shuv significa literalmente «hacer volver», «restaurar a su punto de origen». El pastor no restaura a la oveja porque ella lo merezca o porque haya demostrado un rendimiento superior al resto del rebaño; lo hace por fidelidad a su propio carácter y a su nombre de pacto. La gracia no es una recompensa al mérito espiritual; es el compromiso incondicional del Buen Pastor con aquellos a quienes redimió.\n\nEl punto culminante del salmo ocurre cuando el camino desciende al «valle de sombra de muerte» (v. 4). La presencia del Pastor no suprime la realidad de los barrancos oscuros, pero destruye la tiranía de la soledad. Es en ese tramo sombrío donde el pronombre cambia de la tercera persona («Él me hace descansar») a la segunda persona íntima («Tú estás conmigo»). Jesús encarnó esa cercanía suprema al atravesar la oscuridad de la tumba por nosotros, transformando el valle de muerte en una antesala de resurrección y asegurando que su bien y su misericordia nos sigan todos los días.\n\nRecibir hoy su pastoreo no es un premio para las vacaciones, sino una decisión diaria de humildad: aceptar nuestros límites humanos sin culpa y dejar que sea el cayado de la gracia —y no la prisa del mundo— el que guíe cada uno de nuestros pasos.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: 'En Salmos 23:1-2, ¿qué provisión y descanso asegura el salmista que recibe del Señor?',
            options: [
              'Paz temporal solo cuando los enemigos duermen',
              'Que nada le faltará, descansando en delicados pastos y junto a aguas de reposo',
              'Riquezas acumuladas en ciudades amuralladas',
              'Fuerzas para correr sin detenerse nunca',
            ],
            correctIndex: 1,
            explanation: 'Salmos 23:1-2 afirma textualmente que nada faltará al creyente y que el Pastor lo hace descansar en delicados pastos junto a aguas de reposo.',
          },
          {
            question: 'Según Salmos 23:3, ¿por qué causa el Pastor guía al creyente por sendas de justicia?',
            options: [
              'Por amor de su nombre',
              'Por los sacrificios ofrecidos en el altar',
              'Por la perfección moral alcanzada por la oveja',
              'Para ganar fama terrenal ante los reyes vecinos',
            ],
            correctIndex: 0,
            explanation: 'El versículo 3 enseña que el Pastor reconforta el alma y guía por sendas de justicia «por amor de su nombre».',
          },
          {
            question: 'En Salmos 23:4, ¿qué dos instrumentos del Pastor le infunden aliento al creyente en el valle de sombra de muerte?',
            options: [
              'La espada y el escudo',
              'El arpa y el címbalo',
              'La vara y el cayado',
              'El manto y las sandalias',
            ],
            correctIndex: 2,
            explanation: 'El versículo 4 declara: «no temeré mal alguno, porque tú estarás conmigo; tu vara y tu cayado me infundirán aliento».',
          },
          {
            question: '¿Qué dos bendiciones finales declara David que le seguirán y dónde morará por largos días (Salmos 23:6)?',
            options: [
              'El éxito militar y los tributos de las naciones en su palacio',
              'El bien y la misericordia; y en la casa de Jehová morará por largos días',
              'La ausencia total de dificultades en los campos de Judea',
              'La admiración del pueblo en las plazas públicas',
            ],
            correctIndex: 1,
            explanation: 'Salmos 23:6 proclama: «Ciertamente el bien y la misericordia me seguirán todos los días de mi vida, y en la casa de Jehová moraré por largos días».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿por qué descansar en el Pastor no es pereza sino un acto de fe?',
            options: [
              'Porque permite trabajar el doble al día siguiente',
              'Porque reconoce nuestros límites humanos creados y confía en que la gracia marca el ritmo del alma',
              'Porque evita conversaciones difíciles con el prójimo',
              'Porque garantiza que todas las metas se cumplan sin esfuerzo alguno',
            ],
            correctIndex: 1,
            explanation: 'La reflexión enfatiza que aceptar el descanso del Pastor es un acto de fe y humildad que desarma la prisa y la culpa.',
          },
        ],
        prayer:
          'Buen Pastor, perdona mi obstinación cuando sigo corriendo con el alma seca. Detén mi prisa donde haga falta, devuélveme a tu centro y acompáñame con tu vara y tu cayado en los tramos difíciles de esta semana.',
        actionStep:
          'Elige hoy una pausa real de quince minutos al mediodía sin multitarea ni pantallas para caminar o sentarte en silencio y releer despacio los seis versículos del Salmo 23.',
        completed: false,
        highlighted: false,
        highlightTone: 'sage',
        personalNote: '',
      },
      {
        dayNumber: 3,
        dayLabel: 'Día 3',
        title: 'Morar bajo la sombra, no solo visitar el refugio',
        keyVerseRef: 'Salmos 91:1-2',
        keyVerseText: 'El que habita al abrigo del Altísimo morará bajo la sombra del Omnipotente. Diré yo a Jehová: Esperanza mía, y castillo mío.',
        passageRef: 'Salmo 91',
        passageContext:
          'Salmo anónimo de sabiduría y liturgia del templo que alterna tres voces: la confesión del creyente (vv. 1-2), la instrucción del maestro o sacerdote (vv. 3-13) y la promesa directa de Dios al final (vv. 14-16). En el Antiguo Oriente, la «sombra» del rey o de los querubines del arca simbolizaba asilo inviolable. Curiosamente, Satanás citó los versículos 11-12 fuera de contexto al tentar a Jesús en el desierto (Mateo 4:6), omitiendo que la protección divina no es un permiso para la presunción.',
        crossReferences: [
          'Mateo 4:5-7 — Jesús rechaza manipular la promesa del Salmo 91, mostrando la diferencia entre confiar y tentar a Dios.',
          'Salmos 27:4-5 — El anhelo de habitar en la casa del Señor todos los días de la vida.',
        ],
        reflection:
          'Muchas veces tratamos a Dios como si fuera un refugio antiaéreo al que corremos desesperados únicamente cuando suenan las sirenas estridentes de la crisis. El Salmo 91 establece una distinción teológica y vivencial decisiva entre visitar un escondite temporal en momentos de pánico y «habitar al abrigo del Altísimo». El verbo hebreo yashav («habitar», «morar») evoca permanencia hogareña: echar raíces profundas en un lugar familiar, cultivar una comunión diaria y regresar a ese reposo sagrado aunque el cielo exterior esté despejado y no haya indicios visibles de tormenta.\n\nEs fundamental leer este salmo con madurez y honestidad bíblica, despojándolo de cualquier triunfalismo superficial o pensamiento mágico. ¿Promete acaso el texto sagrado que quien confía en Dios jamás sufrirá enfermedad, quebranto económico o pérdida familiar? La historia de los mártires de la fe y el testimonio del propio Señor Jesucristo —quien en el desierto se negó tajantemente a saltar del pináculo del templo cuando Satanás manipuló los versículos 11 y 12— demuestran con contundencia que la fe no es un amuleto profiláctico para evitar el sufrimiento humano. La verdadera seguridad del salmo culmina en el versículo 15 con una promesa entrañable y realista: «Con él estaré yo en la angustia». La garantía divina no consiste en la erradicación mágica de las aflicciones, sino en la presencia soberana, tierna e invencible de Dios dentro de ellas.\n\nBajo esa luz, las imágenes poéticas del versículo 4 —las plumas que abrigan y las alas protectoras— nos recuerdan el celo materno y protector del Señor, mientras que el «escudo y la adarga» certifican que su verdad revelada es una armadura sólida contra las saetas del engaño y la culpa. El creyente no camina invulnerable al dolor, sino custodiado por ángeles ministradores que aseguran que ni una sola prueba sobrepasará el propósito eterno trazado por el Padre.\n\nHabitar permanentemente bajo esa sombra omnipotente derriba la necesidad de vivir a la defensiva. Cuando nuestra identidad y eternidad están ancladas en Aquel que nos amó hasta la cruz, los temores ordinarios —el qué dirán, la incertidumbre financiera o el miedo al futuro— pierden su capacidad de aterrorizarnos y manipular nuestras elecciones.\n\nHoy puedes convertir tu rutina ordinaria en un acto de habitación: no esperes una emergencia para acudir a Dios; conversa con Él en el tráfico, entrégale tu ansiedad antes de una reunión difícil y descansa sabiendo que el Altísimo es tu castillo eterno.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: '¿Cómo confiesa el creyente su relación y confianza con Dios en Salmos 91:1-2?',
            options: [
              'Visitaré el templo cada fiesta anual',
              'Esperanza mía, y castillo mío; mi Dios, en quien confiaré',
              'Mi brazo derecho me sostendrá en cada conflicto',
              'Buscaré señales en el cielo antes de actuar',
            ],
            correctIndex: 1,
            explanation: 'Salmos 91:1-2 proclama que el que habita al abrigo del Altísimo dice a Jehová: «Esperanza mía, y castillo mío; mi Dios, en quien confiaré».',
          },
          {
            question: 'En Salmos 91:4, ¿con qué imágenes poéticas y de defensa se describe la protección de Dios?',
            options: [
              'Con murallas de bronce y torres de marfil',
              'Con plumas te cubrirá, debajo de sus alas estarás seguro, y escudo y adarga es su verdad',
              'Con carros de fuego que destruyen los campos vecinos',
              'Con ropajes de lino fino y coronas de oro',
            ],
            correctIndex: 1,
            explanation: 'Salmos 91:4 afirma textualmente: «Con sus plumas te cubrirá, y debajo de sus alas estarás seguro; escudo y adarga es su verdad».',
          },
          {
            question: 'Según Salmos 91:11-12, ¿qué encargo da Dios a sus ángeles respecto al creyente?',
            options: [
              'Que edifiquen palacios en las alturas',
              'Que juzguen a los pueblos rebeldes de inmediato',
              'Que te guarden en todos tus caminos y en las manos te lleven para que tu pie no tropiece en piedra',
              'Que observen en silencio desde el cielo sin intervenir',
            ],
            correctIndex: 2,
            explanation: 'Los versículos 11 y 12 declaran: «Pues a sus ángeles mandará acerca de ti, que te guarden en todos tus caminos. En las manos te llevarán, para que tu pie no tropiece en piedra».',
          },
          {
            question: '¿Qué promete Dios en Salmos 91:14-15 al que ha conocido su nombre y puesto en Él su amor?',
            options: [
              'Le daré riquezas mayores que las de Salomón',
              'Me invocará y yo le responderé; con él estaré yo en la angustia; lo libraré y le glorificaré',
              'Nunca tendrá que trabajar ni esforzarse en la tierra',
              'Será temido por todos los reyes del mundo',
            ],
            correctIndex: 1,
            explanation: 'En Salmos 91:14-15 Dios promete: «Por cuanto en mí ha puesto su amor, yo también lo libraré... Me invocará, y yo le responderé; con él estaré yo en la angustia».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿qué distingue «habitar» (yashav) en Dios de usarlo como simple amuleto de emergencia?',
            options: [
              'Aprenderse de memoria todos los números de los salmos',
              'Echar raíces diarias de comunión en lo ordinario, sabiendo que la promesa divina no es evadir el dolor sino su presencia invencible en la prueba',
              'Asistir únicamente a retiros espirituales en el campo',
              'Evitar cualquier conversación sobre temas difíciles',
            ],
            correctIndex: 1,
            explanation: 'La reflexión enseña que habitar al abrigo del Altísimo es una permanencia hogareña diaria que confía en la compañía fiel de Dios en medio de la angustia.',
          },
        ],
        prayer:
          'Dios Altísimo, no quiero buscarte solo como salida de emergencia cuando mis planes fallan. Enséñame a habitar contigo en lo ordinario de este día y confío en que estarás conmigo en cualquier angustia que enfrente.',
        actionStep:
          'Elige una breve oración de una línea (por ejemplo: «Tú eres mi refugio y mi confianza») para repetirla mentalmente cada vez que cambies de actividad hoy.',
        completed: false,
        highlighted: true,
        highlightTone: 'sage',
        personalNote: '',
      },
      {
        dayNumber: 4,
        dayLabel: 'Día 4',
        title: 'El Guardián que no parpadea en la subida',
        keyVerseRef: 'Salmos 121:1-2',
        keyVerseText: 'Alzaré mis ojos a los montes; ¿de dónde vendrá mi socorro? Mi socorro viene de Jehová, que hizo los cielos y la tierra.',
        passageRef: 'Salmo 121',
        passageContext:
          'Segundo de los quince «Cánticos graduales» o cantos de ascenso (Salmos 120–134), entonados por peregrinos israelitas mientras subían por caminos montañosos hacia Jerusalén tres veces al año. En la antigüedad, los montes eran lugares ambiguos: por un lado, sedes de santuarios paganos donde se buscaba ayuda de ídolos; por otro, pasos peligrosos llenos de bandidos y despeñaderos. De ahí la pregunta expectante del versículo 1, respondida inmediatamente en el versículo 2.',
        crossReferences: [
          'Jeremías 3:23 — «Ciertamente vanidad son los collados, y el tumulto sobre los montes; ciertamente en Jehová nuestro Dios está la salvación de Israel.»',
          '1 Pedro 5:7 — Echar toda ansiedad sobre Él, porque Él tiene cuidado de nosotros.',
        ],
        reflection:
          'Caminar cuesta arriba durante trayectos prolongados cansa los ojos y achica irremediablemente el horizonte. Cuando la fatiga física o emocional se acumula, tendemos a fijar la mirada exclusivamente en el polvo del metro que tenemos delante, o bien caemos en la tentación de buscar atajos ilusorios en promesas humanas que no pueden sostenernos. En el versículo 1, el peregrino que asciende hacia Jerusalén alza sus ojos hacia las cordilleras que rodean la ciudad santa —montes que en la antigüedad representaban una doble amenaza: por un lado, refugio de asaltantes y bestias en pasos estrechos, y por otro, cumbres donde los pueblos paganos levantaban altares a falsas deidades protectoras—. En esa encrucijada brota la pregunta honesta de toda prueba: «¿De dónde vendrá mi socorro?».\n\nLa respuesta inspirada del versículo 2 no se hace esperar y eleva la perspectiva infinitamente por encima de los riscos montañosos: «Mi socorro viene de Jehová, que hizo los cielos y la tierra». Aquel a quien invocamos en nuestras horas de mayor debilidad no es un ídolo local limitado a un valle geográfico, ni un recurso pasajero creado por manos humanas. Es el Dios omnipotente que concibió las galaxias con su palabra y modeló la inmensidad del firmamento, pero que al mismo tiempo se inclina con ternura personal para cuidar que «no dé tu pie al resbaladero» en el camino polvoriento de tu jornada ordinaria.\n\nEl corazón del salmo late con una insistencia maravillosa: seis veces se repite el verbo hebreo shamar («guardar», «custodiar», «velar con diligencia de centinela»). En los versículos 3 y 4 se establece una de las verdades más consoladoras de toda la Escritura: mientras el caminante terrenal se agota y necesita cerrar los párpados para dormir, el Guardián de Israel jamás parpadea; ni se adormece ni duerme. Nuestra paz nocturna y nuestra estabilidad diurna no descansan en nuestra capacidad de preverlo todo, sino en esa asimetría bendita: nosotros somos criaturas frágiles que necesitan reposar, mientras que Dios es un centinela invencible que nunca abandona su puesto de amor.\n\nPor eso, los versículos 7 y 8 extienden esa cobertura a cada dimensión de nuestra existencia: Dios guardará tu alma de todo mal y velará «tu salida y tu entrada, desde ahora y para siempre». Salir a trabajar, entrar al hogar, emprender un proyecto nuevo o cerrar una etapa difícil quedan envueltos bajo el manto de su soberanía eterna.\n\nHoy no necesitas tener descifrado todo el itinerario del año para avanzar; te basta saber con certidumbre quién sostiene la guardia de tus pasos mientras tú aprendes a descansar.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: '¿Qué pregunta formula el peregrino ante los montes en Salmos 121:1 y cómo responde en el versículo 2?',
            options: [
              'Pregunta quién abrirá las puertas del templo; responde que los guardias',
              'Pregunta de dónde vendrá su socorro; responde que de Jehová, que hizo los cielos y la tierra',
              'Pregunta si habrá lluvia en el camino; responde que el rocío matutino bastará',
              'Pregunta cuánto tiempo tardará el ascenso; responde que tres jornadas completas',
            ],
            correctIndex: 1,
            explanation: 'Salmos 121:1-2 declara: «¿De dónde vendrá mi socorro? Mi socorro viene de Jehová, que hizo los cielos y la tierra».',
          },
          {
            question: 'Según Salmos 121:3-4, ¿qué no permitirá Dios respecto a tu pie y qué cualidad tiene el que guarda a Israel?',
            options: [
              'No permitirá que te canses al correr; duerme durante el día',
              'No dará tu pie al resbaladero; y no se adormecerá ni dormirá',
              'No permitirá que camines por senderos de piedra; se ausenta temporalmente',
              'No permitirá que cambies de calzado; descansa como cualquier vigilante',
            ],
            correctIndex: 1,
            explanation: 'Los versículos 3 y 4 afirman que Dios no dará tu pie al resbaladero y que el que guarda a Israel ni se adormecerá ni dormirá.',
          },
          {
            question: 'En Salmos 121:5-6, ¿de qué dos elementos promete el texto que Jehová guardará al creyente de día y de noche?',
            options: [
              'De la sequía de verano y de la nieve de invierno',
              'Del ejército enemigo y de las bestias salvajes',
              'El sol no te fatigará de día, ni la luna de noche',
              'Del viento del desierto y de las tormentas del mar',
            ],
            correctIndex: 2,
            explanation: 'Salmos 121:6 promete expresamente: «El sol no te fatigará de día, ni la luna de noche».',
          },
          {
            question: '¿Qué promesas concluyentes de protección eterna proclama el salmo en los versículos 7 y 8?',
            options: [
              'Jehová te librará de impuestos y multiplicará tus rebaños',
              'Jehová te guardará de todo mal; él guardará tu alma; guardará tu salida y tu entrada desde ahora y para siempre',
              'Jehová levantará murallas de plata alrededor de tu tienda',
              'Jehová asegurará que nunca enfrentes ningún desacuerdo familiar',
            ],
            correctIndex: 1,
            explanation: 'Salmos 121:7-8 culmina diciendo: «Jehová te guardará de todo mal; Él guardará tu alma. Jehová guardará tu salida y tu entrada desde ahora y para siempre».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿cuál es la «asimetría bendita» que nos permite dormir en paz?',
            options: [
              'Que otros miembros de la congregación hacen guardia nocturna por nosotros',
              'Que nosotros somos criaturas finitas que necesitan reposar, mientras que Dios es incansable y jamás abandona la guardia de nuestra vida',
              'Que las noches son siempre más breves que las jornadas laborales',
              'Que Dios resuelve mágicamente todos los pendientes antes de la medianoche',
            ],
            correctIndex: 1,
            explanation: 'La reflexión destaca la asimetría consoladora entre nuestra fragilidad humana que requiere sueño y el celo incansable de Dios que no duerme.',
          },
        ],
        prayer:
          'Creador de los cielos y de la tierra, levanta mi vista por encima del cansancio y de mis temores inmediatos. Gracias porque mientras yo necesito dormir y detenerme, tú vigilas mi vida con fidelidad inagotable.',
        actionStep:
          'Al terminar tu jornada laboral o académica de hoy, haz una breve oración entregando lo que quedó pendiente antes de acostarte, confiando en la vigilia de Dios.',
        completed: false,
        highlighted: false,
        highlightTone: 'amber',
        personalNote: '',
      },
      {
        dayNumber: 5,
        dayLabel: 'Día 5',
        title: 'Madurez sin pretensiones: acallar el alma',
        keyVerseRef: 'Salmos 131:2',
        keyVerseText: 'En verdad que me he comportado y he acallado mi alma como un niño destetado de su madre; como un niño destetado está mi alma.',
        passageRef: 'Salmo 131',
        passageContext:
          'Uno de los salmos más breves del Salterio —apenas tres versículos—, atribuido a David. El contraste en el versículo 2 es sumamente fino: no habla de un recién nacido que llora con desesperación exigiendo alimento inmediato, sino de un «niño destetado» (gamal) que ya ha aprendido a descansar en los brazos de su madre por el simple gozo de su cercanía, sin exigir nada a cambio. En la tradición espiritual antigua se le ha llamado el salmo de la humildad adulta.',
        crossReferences: [
          'Mateo 18:2-4 — Jesús pone a un niño en medio de sus discípulos y llama a hacerse humildes como él.',
          'Romanos 12:16 — «No altivos, sino asociándoos con los humildes. No seáis sabios en vuestra propia opinión.»',
        ],
        reflection:
          'Gran parte del ruido ensordecedor y de la intranquilidad que nos desgasta por dentro no proviene de la falta de provisiones básicas, sino de la ambición desmedida de protagonismo y de la compulsión ansiosa por descifrarlo todo. En el versículo 1 de este breve pero monumental salmo, David confiesa con transparencia haber renunciado a tres trampas sutiles que envenenan el alma humana: un corazón envanecido por la autosuficiencia, unos ojos altaneros que miran a otros por encima del hombro, y la pretensión agotadora de andar en «grandezas ni en cosas demasiado sublimes para mí». El alma inquieta casi siempre está discutiendo airadamente con la providencia de Dios, quejándose de lo que no comprende o comparándose obsesivamente con las bendiciones ajenas.\n\nFrente a esa pretensión de omnisciencia, la imagen del versículo 2 reconfigura de raíz nuestra concepción de la madurez espiritual. David no se compara con un recién nacido que llora descontroladamente exigiendo alimento inmediato para calmar su apetito voraz. Se compara con un «niño destetado» (gamal) reposando plácidamente en el regazo de su madre. La criatura destetada ya no busca a su madre únicamente como una fuente utilitaria de sustento alimenticio; se acurruca en su pecho simplemente por el gozo inmenso de su cercanía, su calor y su ternura.\n\nAcallar el alma significa precisamente realizar esa transición crucial en nuestra fe: pasar de una religiosidad utilitaria —que solo experimenta calma cuando Dios complace sus demandas inmediatas y responde favorablemente a su lista de peticiones— a una confianza filial y madura que reposa en la persona misma del Señor. El creyente maduro aprende a decir con sinceridad: «Aunque no entienda el porqué de este valle ni vea la resolución inmediata del problema, me basta saber quién es mi Padre celestial».\n\nNótese además que David dice en primera persona: «he acallado mi alma». Esto no sucede de manera mágica ni pasiva. Es una disciplina espiritual deliberada, un ejercicio amable pero firme de predicarnos la verdad bíblica a nosotros mismos cuando los pensamientos intentan desviarse hacia el resentimiento, la queja o el pánico. Jesucristo encarnó esa mansedumbre absoluta: siendo el Rey del universo, no se aferró a su grandeza sino que se despojó a sí mismo y confió enteramente su causa en las manos del Padre.\n\nHoy, encontrar el reposo del Salmo 131 implicará una renuncia voluntaria: suelta la necesidad de tener la última palabra, renuncia a resolver mentalmente asuntos que pertenecen exclusivamente a los designios soberanos de Dios, y acalla tu corazón en su amor incondicional.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: 'En Salmos 131:1, ¿qué tres inclinaciones de orgullo y ambición desmedida rechaza David expresamente?',
            options: [
              'La pereza, la falta de oración y el ayuno desordenado',
              'Un corazón envanecido, ojos altaneros y andar en grandezas o cosas demasiado sublimes para él',
              'El comercio con pueblos extranjeros y las fiestas populares',
              'El temor a los gigantes y la huida en el combate',
            ],
            correctIndex: 1,
            explanation: 'Salmos 131:1 dice textualmente: «Jehová, no se ha envanecido mi corazón, ni mis ojos se enaltecieron; ni anduve en grandezas, ni en cosas demasiado sublimes para mí».',
          },
          {
            question: '¿Con qué tierna figura familiar describe David la serenidad alcanzada en su interior en Salmos 131:2?',
            options: [
              'Como un león joven que duerme tras la cacería',
              'Como un niño destetado de su madre',
              'Como un siervo que recibe su salario al atardecer',
              'Como un navegante que arriba a puerto seguro',
            ],
            correctIndex: 1,
            explanation: 'El versículo 2 afirma: «En verdad que me he comportado y he acallado mi alma como un niño destetado de su madre; como un niño destetado está mi alma conmigo».',
          },
          {
            question: '¿Cuál es la exhortación final que el salmista dirige a toda la comunidad de fe en Salmos 131:3?',
            options: [
              'Construid murallas más altas en Jerusalén',
              'Espera, oh Israel, en Jehová, desde ahora y para siempre',
              'Guardad silencio ante las naciones extranjeras',
              'Multiplicad los cantores en el santuario',
            ],
            correctIndex: 1,
            explanation: 'Salmos 131:3 concluye con la exhortación: «Espera, oh Israel, en Jehová, desde ahora y para siempre».',
          },
          {
            question: 'En Salmos 131:2, ¿qué acción deliberada y voluntaria realiza el salmista sobre su mundo interior delante de Dios?',
            options: [
              'Discutió con sus consejeros hasta convencerlos',
              'Se comportó y acalló activamente su alma',
              'Ignoró sus responsabilidades como gobernante',
              'Esperó una señal visible en las nubes',
            ],
            correctIndex: 1,
            explanation: 'David afirma con determinación espiritual: «En verdad que me he comportado y he acallado mi alma».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿qué distingue espiritualmente a un «niño destetado» de un recién nacido ante Dios?',
            options: [
              'El recién nacido solo está en paz si recibe gratificación inmediata, mientras que el niño destetado descansa por el gozo de la presencia del Padre sin exigir su propia agenda',
              'El niño destetado ya no necesita hablar ni orar con sus padres',
              'El recién nacido comprende mejor las doctrinas teológicas complejas',
              'El niño destetado nunca enfrenta ninguna emoción difícil',
            ],
            correctIndex: 0,
            explanation: 'La reflexión explica que acallar el alma es pasar de una fe utilitaria que exige satisfacción inmediata a una comunión madura que descansa en quién es Dios.',
          },
        ],
        prayer:
          'Padre, limpia mi corazón de la altivez y de la ansiedad por demostrar lo que valgo. Enséñame a acallar mi alma junto a ti, no porque entienda cada porqué, sino porque conozco tu bondad.',
        actionStep:
          'Practica hoy escuchar sin interrumpir ni buscar el protagonismo en tu próxima conversación familiar o de trabajo.',
        completed: false,
        highlighted: false,
        highlightTone: 'stone',
        personalNote: '',
      },
      {
        dayNumber: 6,
        dayLabel: 'Día 6',
        title: 'La paz de ser conocidos sin máscaras',
        keyVerseRef: 'Salmos 139:23-24',
        keyVerseText: 'Examíname, oh Dios, y conoce mi corazón; pruébame y conoce mis pensamientos; y ve si hay en mí camino de perversidad, y guíame en el camino eterno.',
        passageRef: 'Salmo 139',
        passageContext:
          'David escribe un poema profundamente personal sobre la omnisciencia (vv. 1-6), la omnipresencia (vv. 7-12) y el cuidado creador de Dios desde el vientre materno (vv. 13-16). La palabra inicial «examíname» (chaqar) describe una inspección minera profunda: excavar hasta dar con la veta real. Es notable que el mismo salmista que comienza asombrado de ser totalmente conocido termina pidiendo voluntariamente ser examinado.',
        crossReferences: [
          'Hebreos 4:13-16 — Todas las cosas están desnudas ante Aquel a quien rendimos cuentas, pero tenemos un Sumo Sacerdote compasivo.',
          '1 Juan 1:9 — Si confesamos nuestros pecados, Él es fiel y justo para perdonar y limpiar toda maldad.',
        ],
        reflection:
          'Vivir sosteniendo una fachada de perfección consume cantidades exorbitantes de energía emocional y espiritual. En una sociedad moldeada por la aprobación exterior y las apariencias calculadas, el miedo más hondo del ser humano es el temor al desenmascaramiento: la convicción secreta de que si otros —o incluso Dios mismo— contemplaran con total crudeza nuestras motivaciones mezcladas, nuestras debilidades inconfesables y nuestros pensamientos más oscuros, seríamos inevitablemente rechazados y abandonados. El Salmo 139 desmantela ese agotamiento desde sus cimientos más profundos mediante una de las declaraciones más sublimes y personales de toda la teología bíblica: Dios ya lo conoce todo, y aun así nos ama con fidelidad eterna.\n\nEn los versículos 1 al 6, David no contempla la omnisciencia divina como un frío concepto filosófico o un dogma abstracto de la academia teológica. La experimenta en su propia carne: Dios conoce su sentarse y su levantarse, discierne desde lejos la raíz de cada pensamiento antes de que tome forma consciente, escudriña su andar diario y su descanso nocturno, y sabe la palabra completa antes de que roce la punta de su lengua. No existe rincón oculto en nuestra alma donde podamos refugiarnos de su mirada. Y en los versículos 7 al 12, esa omnisciencia se abraza con la omnipresencia: si subimos al cielo, allí está Él; si descendemos a los abismos del dolor o del Seol, allí permanece su mano protectora; aun las tinieblas más densas resplandecen como el mediodía delante de su santidad.\n\nEsa verdad sería aterradora y paralizante si Dios fuera únicamente un juez implacable que busca motivos para condenarnos. Pero los versículos 13 al 18 revelan el corazón de un Creador artesanal que tejió con primor nuestras entrañas en el vientre materno, cuyos pensamientos hacia nosotros son más numerosos que las arenas de la orilla del mar. En el evangelio de Jesucristo, esa omnisciencia se convierte en la mayor fuente de consuelo y libertad: en la cruz del Calvario, Dios contempló toda nuestra bancarrota moral, cargó cada uno de nuestros pecados sobre el Hijo amado y nos vistió con la justicia perfecta de Cristo. Ya no tenemos nada que esconder porque todo fue expuesto y todo fue cubierto por su sangre redentora.\n\nPor esa razón liberadora, David no huye avergonzado como Adán entre los árboles del huerto; al contrario, termina el salmo en los versículos 23 y 24 abriendo de par en par las puertas de su corazón: «Examíname, oh Dios, y conoce mi corazón; pruébame y conoce mis pensamientos; y ve si hay en mí camino de perversidad, y guíame en el camino eterno». «Camino de perversidad» alude a rutas secretas de dolor, resentimiento o autoengaño que nos envenenan por dentro mientras conservamos una sonrisa fingida hacia afuera. Pedirle a Dios que nos examine no es invocar un juicio condenatorio, sino entregarnos voluntariamente a una cirugía sanadora.\n\nHoy puedes soltar el peso insoportable de fingir: preséntate ante tu Padre celestial exactamente tal como estás, deja que su gracia alumbre lo que debe ser sanado y camina libre a la luz del camino eterno.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: 'En Salmos 139:1-4, ¿qué alcance tiene el conocimiento íntimo que Dios tiene de cada persona?',
            options: [
              'Conoce únicamente las oraciones pronunciadas en público',
              'Conoce su sentarse, su levantarse, sus pensamientos lejanos, su andar, su reposo y cada palabra antes de ser dicha',
              'Interviene solo cuando los reyes cometen delitos graves',
              'Depende de que el ser humano informe a Dios cada noche',
            ],
            correctIndex: 1,
            explanation: 'Salmos 139:1-4 detalla que Dios conoce el sentarse, levantarse, pensamientos, andar, reposo y cada palabra en la lengua antes de hablar.',
          },
          {
            question: 'Según los versículos 7 al 10, ¿es posible esconderse del Espíritu de Dios o huir de su presencia?',
            options: [
              'Sí, escondiéndose en las profundidades de cavernas oscuras',
              'Sí, viajando más allá de las fronteras de Canaán',
              'No; aunque suba a los cielos, baje al Seol o habite en el extremo del mar, allí le guiará su mano y le asirá su diestra',
              'Solo durante las noches sin luna',
            ],
            correctIndex: 2,
            explanation: 'Salmos 139:7-10 afirma que ni en los cielos, ni en el Seol, ni en el extremo del mar es posible alejarse de la presencia y de la mano de Dios.',
          },
          {
            question: '¿Por qué motivo alaba David al Creador en Salmos 139:13-14?',
            options: [
              'Porque recibió riquezas y coronas de parte de sus súbditos',
              'Porque Dios formó sus entrañas y lo hizo en el vientre de su madre; y formidables y maravillosas son sus obras',
              'Porque nunca conoció el dolor físico en sus batallas',
              'Porque Dios derrotó a los filisteos en una sola jornada',
            ],
            correctIndex: 1,
            explanation: 'Los versículos 13 y 14 afirman: «Porque tú formaste mis entrañas; tú me hiciste en el vientre de mi madre... porque formidables, maravillosas son tus obras».',
          },
          {
            question: '¿Qué peticiones culminantes de examen y guía eleva David en Salmos 139:23-24?',
            options: [
              'Que Dios oculte sus faltas pasadas ante el pueblo',
              'Que examine su corazón, pruebe sus pensamientos, vea si hay camino de perversidad y lo guíe en el camino eterno',
              'Que le otorgue larga vida y victorias políticas permanentes',
              'Que castigue de inmediato a todos sus detractores',
            ],
            correctIndex: 1,
            explanation: 'Salmos 139:23-24 ora: «Examíname, oh Dios, y conoce mi corazón; pruébame y conoce mis pensamientos; y ve si hay en mí camino de perversidad, y guíame en el camino eterno».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿por qué la omnisciencia de Dios es un alivio sanador en lugar de una amenaza en Cristo?',
            options: [
              'Porque en la cruz nuestras culpas fueron expuestas y perdonadas por gracia, liberándonos de la carga de fingir y sostener fachadas',
              'Porque Dios olvida nuestros pensamientos cuando estamos ocupados trabajando',
              'Porque nos asegura que nunca tendremos que pedir perdón a nadie',
              'Porque garantiza que nadie note nuestras equivocaciones en el grupo',
            ],
            correctIndex: 0,
            explanation: 'La reflexión enseña que ser plenamente conocidos y a la vez plenamente amados en el evangelio destruye el miedo al rechazo y la tiranía de las apariencias.',
          },
        ],
        prayer:
          'Señor que me conoces mejor de lo que me conozco yo mismo, gracias porque no tengo que actuar delante de ti. Saca a la luz lo que hoy me daña por dentro, perdóname por tu gracia y guíame en tu camino eterno.',
        actionStep:
          'Dedica cinco minutos al final del día a un examen sincero por escrito: agradece una evidencia de gracia y confiesa sin excusas un área donde necesites corrección.',
        completed: false,
        highlighted: false,
        highlightTone: 'amber',
        personalNote: '',
      },
      {
        dayNumber: 7,
        dayLabel: 'Día 7',
        title: 'Educar la memoria contra la ingratitud',
        keyVerseRef: 'Salmos 103:2',
        keyVerseText: 'Bendice, alma mía, a Jehová, y no olvides ninguno de sus beneficios.',
        passageRef: 'Salmo 103',
        passageContext:
          'Himno davídico de alabanza íntima donde el salmista no habla primero a una congregación, sino a su propia alma («Bendice, alma mía»). En el versículo 8 cita la gran revelación del carácter de Dios dada a Moisés en Éxodo 34:6 («Misericordioso y clemente es Jehová; lento para la ira, y grande en misericordia»). La palabra clave «misericordia» (hesed) designa el amor leal e inquebrantable de pacto que no se retira ante la fragilidad humana.',
        crossReferences: [
          'Éxodo 34:6-7 — La declaración fundacional del nombre y carácter compasivo de Dios en el Sinaí.',
          'Lamentaciones 3:21-23 — «Esto recapacitaré en mi corazón, por lo tanto esperaré: por la misericordia de Jehová no hemos sido consumidos.»',
        ],
        reflection:
          'La ansiedad crónica y el desánimo espiritual padecen invariablemente de una memoria extremadamente frágil y selectiva. Basta con que una sola noticia adversa aparezca en el horizonte, o que una pequeña expectativa cotidiana se frustre, para que olvidemos de inmediato decenas de oraciones contestadas, provisiones providenciales en tiempos de escasez y fuerzas sobrenaturales recibidas en temporadas anteriores. Por esa razón, el Salmo 103 no comienza con una queja ni con una súplica tímida; abre con una orden pastoral enérgica y amorosa que David se dirige a su propio fuero interno: «Bendice, alma mía, a Jehová, y no olvides ninguno de sus beneficios». La gratitud bíblica no consiste en una ingenuidad voluntaria que niega las aflicciones de la semana que termina; es la santa negativa a permitir que la queja o el cinismo escriban el veredicto final de nuestra historia.\n\nEn los versículos 3 al 5 resplandece la sabiduría divina en el orden de prioridades espirituales. Antes de enumerar la salud física, el bienestar material o la renovación exterior de nuestras fuerzas, el salmista sitúa en la cumbre absoluta el regalo del perdón: «Él es quien perdona todas tus iniquidades». David comprende que la herida más mortal del alma humana no es la carencia material, sino la separación de Dios provocada por el pecado. Quien sabe con convicción inquebrantable que su deuda eterna ha sido cancelada y alejada «cuanto está lejos el oriente del occidente» (v. 12) posee un ancla incorruptible que ninguna marea semanal puede arrancarle.\n\nA partir del versículo 13, el poema despliega una ternura paternal conmovedora: «Como el padre se compadece de los hijos, se compadece Jehová de los que le temen. Porque él conoce nuestra condición; se acuerda de que somos polvo». Dios no es un supervisor distante e insensible que exige de nosotros un rendimiento sobrehumano; conoce de qué materia fuimos formados, comprende nuestros cansancios y nos cobija con paciencia inagotable mientras su Espíritu obra en nosotros.\n\nEsa compasión infinita halló su culminación gloriosa en Jesucristo. El Hijo eterno descendió hasta nuestro polvo humano, asumió nuestra fragilidad sin pecado y coronó nuestra vida con favores y misericordias en la resurrección. Su hesed —su amor leal de pacto— permanece para siempre sobre aquellos que le temen.\n\nCerrar esta semana educando intencionalmente la memoria en sus beneficios transforma por completo la antesala del lunes: ya no cruzamos el umbral de los próximos siete días paralizados por el miedo a lo incierto, sino sostenidos con firmeza por la fidelidad probada de Aquel que jamás nos dejará.',
        questions: [
          '¿Qué te enseñó?',
          '¿Qué te redarguyó?',
          '¿Qué te corrigió?',
        ],
        comprehensionQuiz: [
          {
            question: 'En Salmos 103:2-3, ¿cuáles son los primeros dos beneficios que David ordena a su alma no olvidar?',
            options: [
              'La victoria sobre los filisteos y la conquista de nuevas tierras',
              'El que perdona todas tus iniquidades y el que sana todas tus dolencias',
              'La abundancia de trigo y el aumento del oro real',
              'El aplauso de las multitudes en las puertas de Sion',
            ],
            correctIndex: 1,
            explanation: 'Salmos 103:2-3 declara: «no olvides ninguno de sus beneficios. Él es quien perdona todas tus iniquidades, el que sana todas tus dolencias».',
          },
          {
            question: 'Según Salmos 103:4-5, ¿de dónde rescata Dios la vida del creyente y cómo rejuvenece sus fuerzas?',
            options: [
              'La rescata del desierto y la renueva como el roble',
              'La rescata del hoyo, la corona de favores y misericordias, y la rejuvenece como el águila',
              'La libra del cautiverio babilónico y la embellece con lino fino',
              'La aparta de las ciudades vecinas y le da descanso sin trabajo',
            ],
            correctIndex: 1,
            explanation: 'Los versículos 4 y 5 dicen: «El que rescata del hoyo tu vida, el que te corona de favores y misericordias... de modo que te rejuvenezcas como el águila».',
          },
          {
            question: '¿Con qué comparación geográfica y cósmica describe el versículo 12 la distancia a la que Dios alejó nuestras rebeliones?',
            options: [
              'Como la distancia del mar Muerto al mar Grande',
              'Cuanto está lejos el oriente del occidente',
              'Como el camino de Dan hasta Beerseba',
              'Como la cima del monte Hermón respecto al valle del Jordán',
            ],
            correctIndex: 1,
            explanation: 'Salmos 103:12 proclama con belleza eterna: «Cuanto está lejos el oriente del occidente, hizo alejar de nosotros nuestras rebeliones».',
          },
          {
            question: 'Según Salmos 103:13-14, ¿por qué causa se compadece Jehová de los que le temen como un padre compasivo?',
            options: [
              'Porque él conoce nuestra condición y se acuerda de que somos polvo',
              'Porque los sacerdotes interceden sin cesar en el altar',
              'Porque el ser humano nunca comete equivocaciones graves',
              'Porque las promesas de la ley son temporales',
            ],
            correctIndex: 0,
            explanation: 'Los versículos 13 y 14 afirman: «Como el padre se compadece de los hijos, se compadece Jehová de los que le temen. Porque él conoce nuestra condición; se acuerda de que somos polvo».',
          },
          {
            question: 'Según la reflexión devocional de hoy, ¿por qué educar activamente la memoria en gratitud bíblica transforma el inicio de una nueva semana?',
            options: [
              'Porque evita tener que hacer presupuestos financieros para el mes',
              'Porque nos niega a que la ansiedad o la queja pasajera escriban toda la historia, arraigando nuestro corazón en el amor leal de Dios',
              'Porque garantiza que nadie en la congregación tenga desánimo',
              'Porque sustituye el estudio bíblico por recuerdos alegres del pasado',
            ],
            correctIndex: 1,
            explanation: 'La reflexión enseña que la gratitud bíblica no es negar el dolor sino negarse a que la queja dicte la historia, cruzando al lunes sostenidos por la fidelidad de Dios.',
          },
        ],
        prayer:
          'Padre compasivo, gracias porque conoces que soy polvo y aun así me rodeas de favores y misericordias. Educa mi memoria para no olvidar tu perdón y tu cuidado fiel al comenzar una nueva semana.',
        actionStep:
          'Escribe tres agradecimientos específicos de esta semana y comparte el versículo que más te habló con un amigo, familiar o miembro de tu iglesia.',
        completed: false,
        highlighted: false,
        highlightTone: 'sage',
        personalNote: '',
      },
    ],
  },
];

export const SEED_PLANS: DevotionalPlan[] = rawSeedPlans.map((p) => sanitizePlan(p as any, 'local', p.id));

