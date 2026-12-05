/* Genova mApp - pannello Abbonamento, account Netlify + Stripe + coupon. */
(function(){
  'use strict';
  if(window.__GENOVA_SUBSCRIPTION_V2__)return;
  window.__GENOVA_SUBSCRIPTION_V2__=true;

  var C={
    it:{
      close:'Chiudi',guestState:'Visitatore',freeState:'Account gratuito',premiumState:'Premium',currentPlan:'Piano attuale',
      menuGuest:'Visitatore',menuLogin:'Accedi o registrati',menuPlans:'Scopri Premium',menuManage:'Il tuo abbonamento',menuAccount:'Info account',
      title:'Genova mApp Premium',heroTitle:'Scopri tutto il potenziale di Genova mApp',heroIntro:'Esplora gratuitamente la città, crea un account per conservare i tuoi contenuti e passa a Premium per usare tutti gli strumenti senza i limiti della versione gratuita.',
      guestTitle:'Visitatore',freeTitle:'Account gratuito',premiumTitle:'Premium',included:'Il tuo livello',
      guestFeatures:['Cerca Eventi richiede un account','GPS + Raggio/Vicino a me, senza account','Note conservate solo su questo dispositivo','Anteprima MiniDoc di 10 secondi','Nessun punto Preferito e nessun Percorso personalizzato'],
      freeFeatures:['Curiosità di Chiese e Forti','5 ricerche Eventi ogni 24 ore','GPS + Raggio/Vicino a me','Preferiti, percorsi e note sincronizzati','Fino a 25 punti Preferiti sulla mappa','3 Percorsi personalizzati','Anteprima MiniDoc di 10 secondi'],
      premiumFeatures:['Curiosità di Chiese e Forti','30 ricerche Eventi ogni 24 ore','GPS + Raggio/Vicino a me','Preferiti, percorsi e note sincronizzati','Punti Preferiti illimitati','Percorsi personalizzati illimitati','MiniDoc completi'],
      activateTitle:'Attiva il tuo abbonamento',activateGuest:'Accedi o crea gratuitamente il tuo account prima di aprire il checkout sicuro di Stripe.',activateFree:'Il tuo account è pronto. Scegli la durata dell’abbonamento e continua con Stripe.',
      monthly:'Mensile',monthlyPrice:'0,89 € / mese',flexible:'Flessibile',yearly:'Annuale',yearlyPrice:'5,99 € / anno',recommended:'Consigliato',saving:'Risparmi circa il 44%',
      promoTitle:'Hai un codice promozionale?',promoHint:'Inseriscilo qui per attivare un periodo Premium gratuito, se previsto dal codice.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Attiva codice',promoLogin:'Accedi per usare il codice',promoWorking:'Verifica del codice…',promoSuccess:'Codice attivato. Premium disponibile fino al {date}.',promoInvalid:'Codice promozionale non valido.',promoUsed:'Questo codice è già stato utilizzato.',promoExpired:'Questo codice promozionale è scaduto.',promoAlreadyPremium:'Hai già Premium attivo. Potrai usare un codice quando terminerà il periodo attuale.',promoError:'Non è stato possibile verificare il codice. Riprova tra poco.',couponPlan:'Promozione con coupon',couponNoRenewal:'Nessun rinnovo automatico.',
      invoice:'Richiedo la fattura',invoiceHint:'I dati fiscali saranno richiesti nel checkout quando necessario.',loginCta:'Accedi o registrati',checkoutCta:'Continua con Stripe',activeCta:'Gestisci su Stripe',
      secure:'Pagamento sicuro gestito da Stripe.',renewalTerms:'Rinnovo automatico. Puoi disdire in qualsiasi momento e mantenere Premium fino alla fine del periodo già pagato.',
      seller:'Servizio venduto da Associazione Indie Club.',support:'Assistenza',terms:'Termini del servizio',privacy:'Privacy',legalPreparing:'Documento in preparazione',
      checkoutPending:'Il servizio di pagamento non è momentaneamente disponibile. Riprova tra poco.',working:'Apertura del checkout…',error:'Non è stato possibile aprire il checkout. Riprova tra poco.',
      activeTitle:'Il tuo abbonamento Premium è attivo',user:'Utente',plan:'Piano',renewal:'Prossimo rinnovo',accessUntil:'Accesso fino al',managePending:'Il portale di gestione Stripe non è momentaneamente disponibile. Riprova tra poco.',unknown:'—'
    },
    en:{
      close:'Close',guestState:'Visitor',freeState:'Free account',premiumState:'Premium',currentPlan:'Current plan',
      menuGuest:'Visitor',menuLogin:'Log in or sign up',menuPlans:'Discover Premium',menuManage:'Your subscription',menuAccount:'Account info',
      title:'Genova mApp Premium',heroTitle:'Unlock the full potential of Genova mApp',heroIntro:'Explore the city for free, create an account to keep your content, and upgrade to Premium to use every tool without the free plan limits.',
      guestTitle:'Visitor',freeTitle:'Free account',premiumTitle:'Premium',included:'Your level',
      guestFeatures:['Event search requires an account','GPS + Radius/Near me, no account needed','Notes stored only on this device','10-second MiniDoc preview','No Favourite points or custom Routes'],
      freeFeatures:['Church and fort curiosities','5 Event searches every 24 hours','GPS + Radius/Near me','Favourites, routes and notes synced','Up to 25 Favourite map points','3 custom Routes','10-second MiniDoc preview'],
      premiumFeatures:['Church and fort curiosities','30 Event searches every 24 hours','GPS + Radius/Near me','Favourites, routes and notes synced','Unlimited Favourite points','Unlimited custom Routes','Full MiniDocs'],
      activateTitle:'Activate your subscription',activateGuest:'Log in or create your free account before opening the secure Stripe checkout.',activateFree:'Your account is ready. Choose your billing period and continue with Stripe.',
      monthly:'Monthly',monthlyPrice:'€0.89 / month',flexible:'Flexible',yearly:'Yearly',yearlyPrice:'€5.99 / year',recommended:'Recommended',saving:'Save about 44%',
      promoTitle:'Do you have a promo code?',promoHint:'Enter it here to activate a free Premium period, when included with the code.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Activate code',promoLogin:'Log in to use the code',promoWorking:'Checking code…',promoSuccess:'Code activated. Premium is available until {date}.',promoInvalid:'Invalid promo code.',promoUsed:'This code has already been used.',promoExpired:'This promo code has expired.',promoAlreadyPremium:'Premium is already active. You can use a code after your current period ends.',promoError:'The code could not be checked. Please try again shortly.',couponPlan:'Coupon promotion',couponNoRenewal:'No automatic renewal.',
      invoice:'I need an invoice',invoiceHint:'Billing details will be requested at checkout when needed.',loginCta:'Log in or sign up',checkoutCta:'Continue with Stripe',activeCta:'Manage on Stripe',
      secure:'Secure payment powered by Stripe.',renewalTerms:'Renews automatically. Cancel at any time and keep Premium until the end of the paid period.',
      seller:'Service sold by Associazione Indie Club.',support:'Support',terms:'Terms of service',privacy:'Privacy',legalPreparing:'Document in preparation',
      checkoutPending:'The payment service is temporarily unavailable. Please try again shortly.',working:'Opening checkout…',error:'Checkout could not be opened. Please try again shortly.',
      activeTitle:'Your Premium subscription is active',user:'User',plan:'Plan',renewal:'Next renewal',accessUntil:'Access until',managePending:'The Stripe management portal is temporarily unavailable. Please try again shortly.',unknown:'—'
    },
    es:{
      close:'Cerrar',guestState:'Visitante',freeState:'Cuenta gratuita',premiumState:'Premium',currentPlan:'Plan actual',
      menuGuest:'Visitante',menuLogin:'Acceder o registrarse',menuPlans:'Descubre Premium',menuManage:'Tu suscripción',menuAccount:'Datos de la cuenta',
      title:'Genova mApp Premium',heroTitle:'Descubre todo el potencial de Genova mApp',heroIntro:'Explora la ciudad gratis, crea una cuenta para conservar tus contenidos y pásate a Premium para utilizar todas las herramientas sin los límites del plan gratuito.',
      guestTitle:'Visitante',freeTitle:'Cuenta gratuita',premiumTitle:'Premium',included:'Tu nivel',
      guestFeatures:['La búsqueda de Eventos requiere una cuenta','GPS + Radio/Cerca de mí, sin cuenta','Notas guardadas solo en este dispositivo','Vista previa MiniDoc de 10 segundos','Sin puntos Favoritos ni Rutas personalizadas'],
      freeFeatures:['Curiosidades de iglesias y fuertes','5 búsquedas de Eventos cada 24 horas','GPS + Radio/Cerca de mí','Favoritos, rutas y notas sincronizados','Hasta 25 puntos Favoritos en el mapa','3 Rutas personalizadas','Vista previa MiniDoc de 10 segundos'],
      premiumFeatures:['Curiosidades de iglesias y fuertes','30 búsquedas de Eventos cada 24 horas','GPS + Radio/Cerca de mí','Favoritos, rutas y notas sincronizados','Puntos Favoritos ilimitados','Rutas personalizadas ilimitadas','MiniDoc completos'],
      activateTitle:'Activa tu suscripción',activateGuest:'Accede o crea gratis tu cuenta antes de abrir el pago seguro de Stripe.',activateFree:'Tu cuenta está lista. Elige la duración y continúa con Stripe.',
      monthly:'Mensual',monthlyPrice:'0,89 € / mes',flexible:'Flexible',yearly:'Anual',yearlyPrice:'5,99 € / año',recommended:'Recomendado',saving:'Ahorra aproximadamente un 44 %',
      promoTitle:'¿Tienes un código promocional?',promoHint:'Introdúcelo aquí para activar un periodo Premium gratuito, si el código lo incluye.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Activar código',promoLogin:'Accede para usar el código',promoWorking:'Comprobando código…',promoSuccess:'Código activado. Premium disponible hasta {date}.',promoInvalid:'Código promocional no válido.',promoUsed:'Este código ya ha sido utilizado.',promoExpired:'Este código promocional ha caducado.',promoAlreadyPremium:'Ya tienes Premium activo. Podrás usar un código cuando termine el periodo actual.',promoError:'No se pudo comprobar el código. Vuelve a intentarlo en breve.',couponPlan:'Promoción con cupón',couponNoRenewal:'Sin renovación automática.',
      invoice:'Necesito factura',invoiceHint:'Los datos fiscales se solicitarán durante el pago cuando sean necesarios.',loginCta:'Acceder o registrarse',checkoutCta:'Continuar con Stripe',activeCta:'Gestionar en Stripe',
      secure:'Pago seguro gestionado por Stripe.',renewalTerms:'Renovación automática. Puedes cancelar en cualquier momento y conservar Premium hasta el final del periodo pagado.',
      seller:'Servicio vendido por Associazione Indie Club.',support:'Asistencia',terms:'Términos del servicio',privacy:'Privacidad',legalPreparing:'Documento en preparación',
      checkoutPending:'El servicio de pago no está disponible temporalmente. Vuelve a intentarlo en breve.',working:'Abriendo el pago…',error:'No se pudo abrir el pago. Vuelve a intentarlo en breve.',
      activeTitle:'Tu suscripción Premium está activa',user:'Usuario',plan:'Plan',renewal:'Próxima renovación',accessUntil:'Acceso hasta',managePending:'El portal de gestión de Stripe no está disponible temporalmente. Vuelve a intentarlo en breve.',unknown:'—'
    },
    fr:{
      close:'Fermer',guestState:'Visiteur',freeState:'Compte gratuit',premiumState:'Premium',currentPlan:'Formule actuelle',
      menuGuest:'Visiteur',menuLogin:'Se connecter ou s’inscrire',menuPlans:'Découvrir Premium',menuManage:'Votre abonnement',menuAccount:'Infos du compte',
      title:'Genova mApp Premium',heroTitle:'Découvrez tout le potentiel de Genova mApp',heroIntro:'Explorez gratuitement la ville, créez un compte pour conserver vos contenus et passez à Premium pour utiliser tous les outils sans les limites de la formule gratuite.',
      guestTitle:'Visiteur',freeTitle:'Compte gratuit',premiumTitle:'Premium',included:'Votre niveau',
      guestFeatures:['La recherche d’Événements nécessite un compte','GPS + Rayon/À proximité, sans compte','Notes conservées uniquement sur cet appareil','Aperçu MiniDoc de 10 secondes','Aucun point Favori ni Parcours personnalisé'],
      freeFeatures:['Curiosités des églises et des forts','5 recherches Événements toutes les 24 heures','GPS + Rayon/À proximité','Favoris, parcours et notes synchronisés','Jusqu’à 25 points Favoris sur la carte','3 Parcours personnalisés','Aperçu MiniDoc de 10 secondes'],
      premiumFeatures:['Curiosités des églises et des forts','30 recherches Événements toutes les 24 heures','GPS + Rayon/À proximité','Favoris, parcours et notes synchronisés','Points Favoris illimités','Parcours personnalisés illimités','MiniDoc complets'],
      activateTitle:'Activez votre abonnement',activateGuest:'Connectez-vous ou créez gratuitement votre compte avant d’ouvrir le paiement sécurisé Stripe.',activateFree:'Votre compte est prêt. Choisissez la durée et continuez avec Stripe.',
      monthly:'Mensuel',monthlyPrice:'0,89 € / mois',flexible:'Flexible',yearly:'Annuel',yearlyPrice:'5,99 € / an',recommended:'Recommandé',saving:'Économisez environ 44 %',
      promoTitle:'Vous avez un code promotionnel ?',promoHint:'Saisissez-le ici pour activer une période Premium gratuite si elle est prévue par le code.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Activer le code',promoLogin:'Connectez-vous pour utiliser le code',promoWorking:'Vérification du code…',promoSuccess:'Code activé. Premium est disponible jusqu’au {date}.',promoInvalid:'Code promotionnel non valide.',promoUsed:'Ce code a déjà été utilisé.',promoExpired:'Ce code promotionnel a expiré.',promoAlreadyPremium:'Premium est déjà actif. Vous pourrez utiliser un code à la fin de la période actuelle.',promoError:'Impossible de vérifier le code. Réessayez dans quelques instants.',couponPlan:'Promotion avec coupon',couponNoRenewal:'Aucun renouvellement automatique.',
      invoice:'Je souhaite une facture',invoiceHint:'Les données de facturation seront demandées lors du paiement si nécessaire.',loginCta:'Se connecter ou s’inscrire',checkoutCta:'Continuer avec Stripe',activeCta:'Gérer sur Stripe',
      secure:'Paiement sécurisé géré par Stripe.',renewalTerms:'Renouvellement automatique. Résiliez à tout moment et conservez Premium jusqu’à la fin de la période payée.',
      seller:'Service vendu par Associazione Indie Club.',support:'Assistance',terms:'Conditions d’utilisation',privacy:'Confidentialité',legalPreparing:'Document en préparation',
      checkoutPending:'Le service de paiement est momentanément indisponible. Réessayez dans quelques instants.',working:'Ouverture du paiement…',error:'Impossible d’ouvrir le paiement. Réessayez dans quelques instants.',
      activeTitle:'Votre abonnement Premium est actif',user:'Utilisateur',plan:'Formule',renewal:'Prochain renouvellement',accessUntil:'Accès jusqu’au',managePending:'Le portail de gestion Stripe est momentanément indisponible. Réessayez dans quelques instants.',unknown:'—'
    },
    ar:{
      close:'إغلاق',guestState:'زائر',freeState:'حساب مجاني',premiumState:'Premium',currentPlan:'الخطة الحالية',
      menuGuest:'زائر',menuLogin:'تسجيل الدخول أو إنشاء حساب',menuPlans:'اكتشف Premium',menuManage:'اشتراكك',menuAccount:'معلومات الحساب',
      title:'Genova mApp Premium',heroTitle:'اكتشف كل إمكانات Genova mApp',heroIntro:'استكشف المدينة مجانًا، وأنشئ حسابًا للاحتفاظ بمحتواك، وانتقل إلى Premium لاستخدام جميع الأدوات دون قيود الخطة المجانية.',
      guestTitle:'زائر',freeTitle:'حساب مجاني',premiumTitle:'Premium',included:'مستواك',
      guestFeatures:['البحث عن الفعاليات يتطلب حساباً','GPS + النطاق/بالقرب مني، من دون حساب','الملاحظات محفوظة على هذا الجهاز فقط','معاينة MiniDoc لمدة 10 ثوانٍ','لا نقاط مفضلة ولا مسارات مخصصة'],
      freeFeatures:['معلومات عن الكنائس والحصون','5 عمليات بحث عن الفعاليات كل 24 ساعة','GPS + النطاق/بالقرب مني','مزامنة المفضلة والمسارات والملاحظات','حتى 25 نقطة مفضلة على الخريطة','3 مسارات مخصصة','معاينة MiniDoc لمدة 10 ثوانٍ'],
      premiumFeatures:['معلومات عن الكنائس والحصون','30 عملية بحث عن الفعاليات كل 24 ساعة','GPS + النطاق/بالقرب مني','مزامنة المفضلة والمسارات والملاحظات','نقاط مفضلة غير محدودة','مسارات مخصصة غير محدودة','MiniDoc كاملة'],
      activateTitle:'فعّل اشتراكك',activateGuest:'سجّل الدخول أو أنشئ حسابك المجاني قبل فتح صفحة الدفع الآمنة من Stripe.',activateFree:'حسابك جاهز. اختر مدة الاشتراك وتابع مع Stripe.',
      monthly:'شهري',monthlyPrice:'0.89 € / شهر',flexible:'مرن',yearly:'سنوي',yearlyPrice:'5.99 € / سنة',recommended:'موصى به',saving:'وفّر نحو 44٪',
      promoTitle:'هل لديك رمز ترويجي؟',promoHint:'أدخله هنا لتفعيل فترة Premium مجانية إذا كان الرمز يتضمن ذلك.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'تفعيل الرمز',promoLogin:'سجّل الدخول لاستخدام الرمز',promoWorking:'جارٍ التحقق من الرمز…',promoSuccess:'تم تفعيل الرمز. Premium متاح حتى {date}.',promoInvalid:'الرمز الترويجي غير صالح.',promoUsed:'تم استخدام هذا الرمز بالفعل.',promoExpired:'انتهت صلاحية هذا الرمز الترويجي.',promoAlreadyPremium:'Premium نشط بالفعل. يمكنك استخدام رمز بعد انتهاء الفترة الحالية.',promoError:'تعذر التحقق من الرمز. حاول مرة أخرى بعد قليل.',couponPlan:'عرض بقسيمة',couponNoRenewal:'لا يوجد تجديد تلقائي.',
      invoice:'أحتاج إلى فاتورة',invoiceHint:'ستُطلب بيانات الفوترة أثناء الدفع عند الحاجة.',loginCta:'تسجيل الدخول أو إنشاء حساب',checkoutCta:'المتابعة مع Stripe',activeCta:'الإدارة على Stripe',
      secure:'دفع آمن تديره Stripe.',renewalTerms:'يتجدد تلقائيًا. يمكنك الإلغاء في أي وقت والاحتفاظ بـ Premium حتى نهاية الفترة المدفوعة.',
      seller:'الخدمة مقدمة من Associazione Indie Club.',support:'الدعم',terms:'شروط الخدمة',privacy:'الخصوصية',legalPreparing:'المستند قيد الإعداد',
      checkoutPending:'خدمة الدفع غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.',working:'جارٍ فتح صفحة الدفع…',error:'تعذر فتح صفحة الدفع. حاول مرة أخرى بعد قليل.',
      activeTitle:'اشتراك Premium الخاص بك نشط',user:'المستخدم',plan:'الخطة',renewal:'التجديد التالي',accessUntil:'الوصول حتى',managePending:'بوابة إدارة Stripe غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.',unknown:'—'
    },
    ru:{
      close:'Закрыть',guestState:'Гость',freeState:'Бесплатный аккаунт',premiumState:'Premium',currentPlan:'Текущий план',
      menuGuest:'Гость',menuLogin:'Войти или зарегистрироваться',menuPlans:'Узнать о Premium',menuManage:'Ваша подписка',menuAccount:'Данные аккаунта',
      title:'Genova mApp Premium',heroTitle:'Откройте все возможности Genova mApp',heroIntro:'Исследуйте город бесплатно, создайте аккаунт для сохранения материалов и перейдите на Premium, чтобы пользоваться всеми инструментами без ограничений бесплатного плана.',
      guestTitle:'Гость',freeTitle:'Бесплатный аккаунт',premiumTitle:'Premium',included:'Ваш уровень',
      guestFeatures:['Поиск событий требует входа в аккаунт','GPS + Радиус/Рядом со мной без аккаунта','Заметки хранятся только на этом устройстве','10-секундный просмотр MiniDoc','Без Избранных точек и своих Маршрутов'],
      freeFeatures:['Интересные факты о церквях и фортах','5 поисков событий за 24 часа','GPS + Радиус/Рядом со мной','Синхронизация Избранного, маршрутов и заметок','До 25 Избранных точек на карте','3 собственных Маршрута','10-секундный просмотр MiniDoc'],
      premiumFeatures:['Интересные факты о церквях и фортах','30 поисков событий за 24 часа','GPS + Радиус/Рядом со мной','Синхронизация Избранного, маршрутов и заметок','Неограниченное число Избранных точек','Неограниченное число своих Маршрутов','Полные MiniDoc'],
      activateTitle:'Подключите подписку',activateGuest:'Войдите или бесплатно создайте аккаунт перед переходом к защищённой оплате Stripe.',activateFree:'Ваш аккаунт готов. Выберите период подписки и продолжите в Stripe.',
      monthly:'Ежемесячно',monthlyPrice:'0,89 € / месяц',flexible:'Гибко',yearly:'Ежегодно',yearlyPrice:'5,99 € / год',recommended:'Рекомендуем',saving:'Экономия около 44%',
      promoTitle:'У вас есть промокод?',promoHint:'Введите его здесь, чтобы активировать бесплатный период Premium, если он предусмотрен кодом.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Активировать код',promoLogin:'Войдите, чтобы использовать код',promoWorking:'Проверяем код…',promoSuccess:'Код активирован. Premium доступен до {date}.',promoInvalid:'Неверный промокод.',promoUsed:'Этот код уже был использован.',promoExpired:'Срок действия этого промокода истёк.',promoAlreadyPremium:'Premium уже активен. Вы сможете использовать код после окончания текущего периода.',promoError:'Не удалось проверить код. Повторите попытку позже.',couponPlan:'Промо по купону',couponNoRenewal:'Без автоматического продления.',
      invoice:'Мне нужен счёт',invoiceHint:'Платёжные реквизиты будут запрошены при оплате, если это необходимо.',loginCta:'Войти или зарегистрироваться',checkoutCta:'Продолжить в Stripe',activeCta:'Управлять в Stripe',
      secure:'Безопасная оплата через Stripe.',renewalTerms:'Автоматическое продление. Отменить можно в любой момент; Premium действует до конца оплаченного периода.',
      seller:'Услугу предоставляет Associazione Indie Club.',support:'Поддержка',terms:'Условия использования',privacy:'Конфиденциальность',legalPreparing:'Документ готовится',
      checkoutPending:'Платёжный сервис временно недоступен. Повторите попытку позже.',working:'Открываем оплату…',error:'Не удалось открыть оплату. Повторите попытку позже.',
      activeTitle:'Ваша подписка Premium активна',user:'Пользователь',plan:'План',renewal:'Следующее продление',accessUntil:'Доступ до',managePending:'Портал управления Stripe временно недоступен. Повторите попытку позже.',unknown:'—'
    },
    zh:{
      close:'关闭',guestState:'访客',freeState:'免费账户',premiumState:'Premium',currentPlan:'当前方案',
      menuGuest:'访客',menuLogin:'登录或注册',menuPlans:'了解 Premium',menuManage:'你的订阅',menuAccount:'账户信息',
      title:'Genova mApp Premium',heroTitle:'解锁 Genova mApp 的全部功能',heroIntro:'免费探索城市，创建账户以保存你的内容，升级 Premium 后即可使用所有工具，不受免费方案限制。',
      guestTitle:'访客',freeTitle:'免费账户',premiumTitle:'Premium',included:'你的等级',
      guestFeatures:['活动搜索需要登录账号','GPS 和半径/附近功能无需账号即可使用','笔记仅保存在当前设备','MiniDoc 可预览 10 秒','不能收藏地图点或创建自定义路线'],
      freeFeatures:['教堂与堡垒趣闻','每 24 小时可搜索 5 次活动','GPS + 半径/附近功能','同步收藏、路线和笔记','最多收藏 25 个地图点','可创建 3 条自定义路线','MiniDoc 可预览 10 秒'],
      premiumFeatures:['教堂与堡垒趣闻','每 24 小时可搜索 30 次活动','GPS + 半径/附近功能','同步收藏、路线和笔记','不限量收藏地图点','不限量创建自定义路线','完整观看 MiniDoc'],
      activateTitle:'开通订阅',activateGuest:'请先登录或免费创建账户，再进入 Stripe 安全结账页面。',activateFree:'你的账户已准备就绪。请选择订阅周期并继续前往 Stripe。',
      monthly:'月度',monthlyPrice:'0.89 € / 月',flexible:'灵活',yearly:'年度',yearlyPrice:'5.99 € / 年',recommended:'推荐',saving:'约节省 44%',
      promoTitle:'有促销代码吗？',promoHint:'在此输入代码；如该代码包含免费权益，即可激活一段 Premium 免费使用期。',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'激活代码',promoLogin:'登录后使用代码',promoWorking:'正在验证代码…',promoSuccess:'代码已激活。Premium 可使用至 {date}。',promoInvalid:'促销代码无效。',promoUsed:'此代码已被使用。',promoExpired:'此促销代码已过期。',promoAlreadyPremium:'Premium 已处于有效状态。当前期限结束后可再使用代码。',promoError:'无法验证代码，请稍后重试。',couponPlan:'优惠券促销',couponNoRenewal:'不会自动续订。',
      invoice:'我需要发票',invoiceHint:'如有需要，结账时将要求填写开票信息。',loginCta:'登录或注册',checkoutCta:'继续前往 Stripe',activeCta:'在 Stripe 管理',
      secure:'由 Stripe 提供安全支付服务。',renewalTerms:'自动续订。可随时取消，Premium 权益保留至已付款周期结束。',
      seller:'服务由 Associazione Indie Club 销售。',support:'帮助',terms:'服务条款',privacy:'隐私',legalPreparing:'文件准备中',
      checkoutPending:'支付服务暂时不可用，请稍后重试。',working:'正在打开结账页面…',error:'无法打开结账页面，请稍后重试。',
      activeTitle:'你的 Premium 订阅已生效',user:'用户',plan:'方案',renewal:'下次续订',accessUntil:'可使用至',managePending:'Stripe 管理门户暂时不可用，请稍后重试。',unknown:'—'
    },
    lij:{
      close:'Særa',guestState:'Foresto',freeState:'Account gratis',premiumState:'Premium',currentPlan:'Pian de òua',
      menuGuest:'Foresto',menuLogin:'Intra ò registrite',menuPlans:'Descòvri Premium',menuManage:'O teu abonamento',menuAccount:'Informaçioin account',
      title:'Genova mApp Premium',heroTitle:'Descòvri tutto o potensiâ de Genova mApp',heroIntro:'Descòvri a çittæ gratis, crea un account pe tegnî i teu contegnui e passa a Premium pe deuviâ tutti i strumenti sensa i limiti do pian gratis.',
      guestTitle:'Foresto',freeTitle:'Account gratis',premiumTitle:'Premium',included:'O teu livello',
      guestFeatures:['Çerca Eventi o domanda un account','GPS + Raggio/Vixin a mi, sensa account','Nòtte sarvæ solo in sciô dispoxitivo','Anteprimma MiniDoc de 10 secondi','Nisciun ponto Preferio e nisciun Percorso personalizzou'],
      freeFeatures:['Curioxitæ de cexe e fòrti','5 riçerche Eventi ògni 24 oe','GPS + Raggio/Vixin a mi','Preferii, percorsi e nòtte sincronizzæ','Fìnn-a 25 ponti Preferii in sciâ mappa','3 Percorsi personalizzæ','Anteprimma MiniDoc de 10 secondi'],
      premiumFeatures:['Curioxitæ de cexe e fòrti','30 riçerche Eventi ògni 24 oe','GPS + Raggio/Vixin a mi','Preferii, percorsi e nòtte sincronizzæ','Ponti Preferii sensa limite','Percorsi personalizzæ sensa limite','MiniDoc completi'],
      activateTitle:'Ativa o teu abonamento',activateGuest:'Intra ò crea gratis o teu account primma d’arvî o checkout seguo de Stripe.',activateFree:'O teu account o l’é pronto. Çèrni a duâ do abonamento e continoa con Stripe.',
      monthly:'Menscile',monthlyPrice:'0,89 € / meize',flexible:'Flessibile',yearly:'Annuâ',yearlyPrice:'5,99 € / anno',recommended:'Consegiou',saving:'Ti sparagni circa o 44%',
      promoTitle:'Ti gh’æ un còdice promoçionâ?',promoHint:'Scrivilo chi pe ativâ un periodo Premium gratis, se o còdice o-o prevede.',promoPlaceholder:'GENOVAMAPP-XXXXXX',promoCta:'Ativa o còdice',promoLogin:'Intra pe deuviâ o còdice',promoWorking:'Contròllo do còdice…',promoSuccess:'Còdice ativou. Premium disponibile finn-a-o {date}.',promoInvalid:'Còdice promoçionâ no valido.',promoUsed:'Sto còdice o l’é za stæto deuviou.',promoExpired:'Sto còdice promoçionâ o l’é scadûo.',promoAlreadyPremium:'Premium o l’é za ativo. Ti peu deuviâ un còdice quande o periodo atual o finisce.',promoError:'No semmo riescîi a verificâ o còdice. Preuva torna tra un pö.',couponPlan:'Promoçion con coupon',couponNoRenewal:'Nisciun renovo automatico.',
      invoice:'Domando a fatura',invoiceHint:'I dæti fiscali saiàn domandæ into checkout quande servan.',loginCta:'Intra ò registrite',checkoutCta:'Continoa con Stripe',activeCta:'Gestisci in sce Stripe',
      secure:'Pagamento seguo gestio da Stripe.',renewalTerms:'Renovo automatico. Ti peu disdî quande ti veu e tegnî Premium finn-a-a fin do periodo pagou.',
      seller:'Serviçio venduo da Associazione Indie Club.',support:'Assistenza',terms:'Termini do serviçio',privacy:'Privacy',legalPreparing:'Documento in preparaçion',
      checkoutPending:'O serviçio de pagamento o no l’é momentaneamente disponibile. Preuva torna tra un pö.',working:'Arvo o checkout…',error:'No semmo riescîi a arvî o checkout. Preuva torna tra un pö.',
      activeTitle:'O teu abonamento Premium o l’é ativo',user:'Utente',plan:'Pian',renewal:'Pròscimo renovo',accessUntil:'Accesso finn-a-o',managePending:'O portâ de gestion Stripe o no l’é momentaneamente disponibile. Preuva torna tra un pö.',unknown:'—'
    }
  };

  var btn,modal,title,body,closeButton,busy=false,lastFocused=null,selectedPlan='yearly';
  function lang(){try{return String(localStorage.getItem('lang')||document.documentElement.lang||'it').toLowerCase().split(/[-_]/)[0];}catch(_e){return'it';}}
  function t(){return C[lang()]||C.it;}
  function account(){return window.GenovaAccount?window.GenovaAccount.getState():{user:null,subscription:null,active:false};}
  function tier(){if(window.GenovaEntitlements)return window.GenovaEntitlements.currentTier();var s=account();return s.active?'premium':(s.user?'free':'guest');}
  function displayName(user){var m=(user&&user.user_metadata)||{};return String(m.full_name||m.name||(user&&user.email||'').split('@')[0]||t().user);}
  function date(value){if(!value)return t().unknown;try{return new Date(value).toLocaleDateString(lang()==='lij'?'it-IT':lang(),{year:'numeric',month:'long',day:'numeric'});}catch(_e){return new Date(value).toLocaleDateString();}}
  function node(tag,className,text){var el=document.createElement(tag);if(className)el.className=className;if(text!=null)el.textContent=text;return el;}
  function buttonNode(className,text){var el=node('button',className,text);el.type='button';return el;}
  function clearBody(){while(body.firstChild)body.removeChild(body.firstChild);}
  function openModal(){lastFocused=document.activeElement;modal.classList.remove('hidden');document.documentElement.classList.add('sub-v2-open');closeButton.focus();}
  function closeModal(){modal.classList.add('hidden');document.documentElement.classList.remove('sub-v2-open');if(lastFocused&&lastFocused.focus)lastFocused.focus();}
  function tierLabel(code){return code==='premium'?t().premiumState:(code==='free'?t().freeState:t().guestState);}
  function accessRefresh(){var s=account();window.isSubscribed=!!s.active;document.dispatchEvent(new CustomEvent('genova:premium-ui',{detail:{active:!!s.active,tier:tier()}}));}

  function render(){
    if(!btn)return;
    var code=tier();
    btn.dataset.state=code==='premium'?'gold':(code==='free'?'silver':'bronze');
    var img=btn.querySelector('img');if(img)img.src=code==='premium'?'Abbonamento/coin-gold.svg':'Abbonamento/coin-silver.svg';
    var sr=btn.querySelector('.sr-only');if(sr)sr.textContent=tierLabel(code);
    var buttonLabel=(code==='premium'?t().menuManage:t().menuPlans)+' · '+tierLabel(code);
    btn.setAttribute('aria-label',buttonLabel);btn.setAttribute('title',buttonLabel);
    accessRefresh();
  }

  function hero(code){
    var section=node('section','sub-v2-hero');
    var copy=node('div','sub-v2-hero-copy');
    var status=node('span','sub-v2-status');status.appendChild(node('small','',t().currentPlan));status.appendChild(document.createTextNode(' '+tierLabel(code)));
    copy.appendChild(status);copy.appendChild(node('h3','',t().heroTitle));copy.appendChild(node('p','',t().heroIntro));section.appendChild(copy);
    return section;
  }

  function tierCard(code,label,features){
    var card=node('article','sub-v2-tier sub-v2-tier-'+code+(tier()===code?' is-current':''));
    var head=node('div','sub-v2-tier-head');head.appendChild(node('span','sub-v2-tier-pill',label));
    if(tier()===code)head.appendChild(node('span','sub-v2-current-badge',t().included));
    card.appendChild(head);card.appendChild(node('h3','',label));
    var list=node('ul','sub-v2-feature-list');features.forEach(function(feature,index){var unavailable=code==='guest'&&index===features.length-1;var li=node('li',unavailable?'is-unavailable':'');li.appendChild(node('span','sub-v2-check'+(unavailable?' is-unavailable':''),unavailable?'×':'✓'));li.appendChild(node('span','',feature));list.appendChild(li);});card.appendChild(list);
    return card;
  }

  function comparison(){
    var grid=node('section','sub-v2-tier-grid');
    grid.appendChild(tierCard('guest',t().guestTitle,t().guestFeatures));
    grid.appendChild(tierCard('free',t().freeTitle,t().freeFeatures));
    grid.appendChild(tierCard('premium',t().premiumTitle,t().premiumFeatures));
    return grid;
  }

  function setPlan(plan,root){
    selectedPlan=plan==='monthly'?'monthly':'yearly';
    root.querySelectorAll('.sub-v2-plan-choice').forEach(function(choice){var selected=choice.dataset.plan===selectedPlan;choice.classList.toggle('is-selected',selected);choice.setAttribute('aria-pressed',selected?'true':'false');});
    var cta=root.querySelector('.sub-v2-checkout');if(cta&&account().user)cta.textContent=t().checkoutCta+' · '+(selectedPlan==='yearly'?t().yearlyPrice:t().monthlyPrice);
  }

  function planChoice(plan,name,price,badge,detail){
    var choice=buttonNode('sub-v2-plan-choice','');choice.dataset.plan=plan;choice.setAttribute('aria-pressed','false');
    var top=node('span','sub-v2-plan-choice-top');top.appendChild(node('strong','',name));top.appendChild(node('span','sub-v2-plan-badge',badge));
    choice.appendChild(top);choice.appendChild(node('span','sub-v2-plan-price',price));if(detail)choice.appendChild(node('small','',detail));
    return choice;
  }

  function notice(root,message,isError){
    var old=root.querySelector('.sub-v2-action-notice');if(old)old.remove();
    var el=node('p','sub-v2-action-notice'+(isError?' is-error':''),message);el.setAttribute('role','status');
    var actions=root.querySelector('.sub-v2-action-row');actions.parentNode.insertBefore(el,actions.nextSibling);
  }

  function promoMessage(box,message,isError,isSuccess){
    var status=box.querySelector('.sub-v2-promo-status');if(!status)return;
    status.textContent=message||'';status.hidden=!message;
    status.classList.toggle('is-error',!!isError);status.classList.toggle('is-success',!!isSuccess);
  }

  function promoErrorMessage(code){
    if(code==='coupon_invalid')return t().promoInvalid;
    if(code==='coupon_used')return t().promoUsed;
    if(code==='coupon_expired')return t().promoExpired;
    if(code==='already_premium')return t().promoAlreadyPremium;
    return t().promoError;
  }

  async function redeemPromo(box,input,cta){
    var s=account();
    if(!s.user){closeModal();if(window.GenovaAuth)window.GenovaAuth.open('login');return;}
    var value=String(input.value||'').trim();
    if(!value){promoMessage(box,t().promoInvalid,true,false);input.focus();return;}
    if(busy)return;busy=true;cta.disabled=true;input.disabled=true;var original=cta.textContent;cta.textContent=t().promoWorking;promoMessage(box,'',false,false);
    try{
      if(!window.GenovaBilling||typeof window.GenovaBilling.redeemCoupon!=='function')throw new Error('coupon_unavailable');
      var result=await window.GenovaBilling.redeemCoupon(value);
      var message=String(t().promoSuccess).replace('{date}',date(result&&result.currentPeriodEnd));
      promoMessage(box,message,false,true);
      if(window.GenovaAccount&&typeof window.GenovaAccount.syncNow==='function')await window.GenovaAccount.syncNow();
    }catch(error){promoMessage(box,promoErrorMessage(error&&error.message),true,false);}
    finally{busy=false;cta.disabled=false;input.disabled=false;cta.textContent=original;}
  }

  function promoBox(){
    var s=account(),box=node('section','sub-v2-promo');
    var copy=node('div','sub-v2-promo-copy');copy.appendChild(node('h4','',t().promoTitle));copy.appendChild(node('p','',t().promoHint));box.appendChild(copy);
    var row=node('div','sub-v2-promo-row');var input=document.createElement('input');input.type='text';input.className='sub-v2-promo-input';input.placeholder=t().promoPlaceholder;input.setAttribute('aria-label',t().promoTitle);input.autocomplete='off';input.autocapitalize='characters';input.spellcheck=false;input.maxLength=32;
    input.addEventListener('input',function(){var start=input.selectionStart;input.value=input.value.toUpperCase();try{input.setSelectionRange(start,start);}catch(_e){}});
    var cta=buttonNode('sub-v2-promo-button',s.user?t().promoCta:t().promoLogin);cta.addEventListener('click',function(){redeemPromo(box,input,cta);});input.addEventListener('keydown',function(event){if(event.key==='Enter'){event.preventDefault();redeemPromo(box,input,cta);}});
    row.appendChild(input);row.appendChild(cta);box.appendChild(row);var status=node('p','sub-v2-promo-status','');status.hidden=true;status.setAttribute('role','status');box.appendChild(status);return box;
  }

  async function beginCheckout(root,cta){
    var s=account();
    if(!s.user){closeModal();if(window.GenovaAuth)window.GenovaAuth.open('login');return;}
    if(busy)return;busy=true;cta.disabled=true;var original=cta.textContent;cta.textContent=t().working;
    var invoice=!!(root.querySelector('#sub-v2-invoice')&&root.querySelector('#sub-v2-invoice').checked);
    try{
      if(window.GenovaBilling&&typeof window.GenovaBilling.createCheckoutSession==='function'){
        var result=await window.GenovaBilling.createCheckoutSession({plan:selectedPlan,invoiceRequested:invoice});
        if(result&&result.url){window.location.assign(result.url);return;}
        throw new Error('missing_checkout_url');
      }
      notice(root,t().checkoutPending,false);
      document.dispatchEvent(new CustomEvent('genova:checkout-ready',{detail:{plan:selectedPlan,invoiceRequested:invoice,connected:false}}));
    }catch(_e){notice(root,t().error,true);}
    finally{busy=false;cta.disabled=false;cta.textContent=original;}
  }

  async function openPortal(root,cta){
    if(busy)return;busy=true;cta.disabled=true;
    try{
      if(window.GenovaBilling&&typeof window.GenovaBilling.createPortalSession==='function'){
        var result=await window.GenovaBilling.createPortalSession();if(result&&result.url){window.location.assign(result.url);return;}
      }
      notice(root,t().managePending,false);
    }catch(_e){notice(root,t().error,true);}
    finally{busy=false;cta.disabled=false;}
  }

  function legalFooter(){
    var footer=node('footer','sub-v2-legal');footer.appendChild(node('p','',t().seller));
    var links=node('div','sub-v2-legal-links');
    var support=document.createElement('a');support.href='mailto:comunicazione.sdac@gmail.it';support.textContent=t().support+': comunicazione.sdac@gmail.it';links.appendChild(support);
    [t().terms,t().privacy].forEach(function(label){links.appendChild(node('span','sub-v2-legal-pending',label+' · '+t().legalPreparing));});
    footer.appendChild(links);return footer;
  }

  function activation(){
    var s=account(),section=node('section','sub-v2-activation');section.appendChild(node('h3','',s.active?t().activeTitle:t().activateTitle));
    if(s.active){
      var sub=s.subscription||{},details=node('dl','sub-v2-details');
      var adminOverride=sub.adminOverride===true;var couponActive=sub.source==='coupon'||sub.plan==='coupon';var rows;
      if(adminOverride)rows=[[t().user,displayName(s.user)],[t().plan,t().premiumState]];
      else if(couponActive)rows=[[t().user,displayName(s.user)],[t().plan,t().couponPlan],[t().accessUntil,date(sub.currentPeriodEnd)]];
      else rows=[[t().user,displayName(s.user)],[t().plan,sub.plan==='monthly'?t().monthly:t().yearly],[sub.cancelAtPeriodEnd?t().accessUntil:t().renewal,date(sub.currentPeriodEnd||sub.renewsAt)]];
      rows.forEach(function(pair){details.appendChild(node('dt','',pair[0]));details.appendChild(node('dd','',pair[1]));});section.appendChild(details);
      if(!adminOverride&&!couponActive){var manage=buttonNode('sub-v2-checkout',t().activeCta);manage.addEventListener('click',function(){openPortal(section,manage);});var activeRow=node('div','sub-v2-action-row');activeRow.appendChild(manage);section.appendChild(activeRow);}
      section.appendChild(node('p','sub-v2-secure',couponActive?t().couponNoRenewal:t().secure));return section;
    }
    section.appendChild(node('p','sub-v2-activation-intro',s.user?t().activateFree:t().activateGuest));
    var choices=node('div','sub-v2-plan-choices');var monthly=planChoice('monthly',t().monthly,t().monthlyPrice,t().flexible,'');var yearly=planChoice('yearly',t().yearly,t().yearlyPrice,t().recommended,t().saving);choices.appendChild(yearly);choices.appendChild(monthly);section.appendChild(choices);
    monthly.addEventListener('click',function(){setPlan('monthly',section);});yearly.addEventListener('click',function(){setPlan('yearly',section);});
    section.appendChild(promoBox());
    var invoice=node('label','sub-v2-invoice');var checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.id='sub-v2-invoice';invoice.appendChild(checkbox);var invoiceCopy=node('span','');invoiceCopy.appendChild(node('strong','',t().invoice));invoiceCopy.appendChild(node('small','',t().invoiceHint));invoice.appendChild(invoiceCopy);section.appendChild(invoice);
    var actionRow=node('div','sub-v2-action-row');var cta=buttonNode('sub-v2-checkout',s.user?t().checkoutCta:t().loginCta);cta.addEventListener('click',function(){beginCheckout(section,cta);});actionRow.appendChild(cta);section.appendChild(actionRow);
    section.appendChild(node('p','sub-v2-secure',t().secure+' '+t().renewalTerms));setPlan(selectedPlan,section);return section;
  }

  function showPanel(){
    var code=tier();title.textContent=t().title;closeButton.setAttribute('aria-label',t().close);modal.setAttribute('dir',lang()==='ar'?'rtl':'ltr');clearBody();body.appendChild(hero(code));body.appendChild(comparison());body.appendChild(activation());body.appendChild(legalFooter());openModal();
  }

  function boot(){
    btn=document.getElementById('btn-sub');modal=document.getElementById('sub-modal');if(!btn||!modal)return;
    title=document.getElementById('sub-modal-title');body=document.getElementById('sub-modal-body');closeButton=modal.querySelector('.sub-modal-close');closeButton.type='button';
    btn.addEventListener('click',function(event){event.preventDefault();showPanel();});
    closeButton.addEventListener('click',closeModal);modal.addEventListener('click',function(event){if(event.target===modal)closeModal();});
    document.addEventListener('keydown',function(event){if(event.key==='Escape'&&!modal.classList.contains('hidden'))closeModal();});
    document.addEventListener('genova:subscription-changed',function(){render();if(!modal.classList.contains('hidden'))showPanel();});
    document.addEventListener('genova:auth-changed',function(){render();if(!modal.classList.contains('hidden'))showPanel();});
    document.addEventListener('app:set-lang',function(){render();if(!modal.classList.contains('hidden'))showPanel();});render();
    window.GenovaSubscription={open:showPanel,close:closeModal,selectedPlan:function(){return selectedPlan;}};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
