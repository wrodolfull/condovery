'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Gift,
  HeartHandshake,
  Home,
  KeyRound,
  Lock,
  Menu,
  MessageCircle,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  UserRound,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import './landing.css';

type PreviewCategoryKey = 'destaques' | 'padaria' | 'doces' | 'servicos';

interface PreviewProduct {
  title: string;
  shop: string;
  price: string;
  image: string;
}

const previewCategories: {
  key: PreviewCategoryKey;
  label: string;
  image: string;
  heading: string;
  products: [PreviewProduct, PreviewProduct];
}[] = [
  {
    key: 'destaques',
    label: 'Destaques',
    image: '/categories/bolos.webp',
    heading: 'Destaques da vizinhança',
    products: [
      {
        title: 'Bolo de cenoura',
        shop: 'Ateliê da Ana · Torre B',
        price: 'R$ 36,00',
        image: '/categories/bolos.webp',
      },
      {
        title: 'Pão de queijo',
        shop: 'Forno do Bloco A',
        price: 'R$ 24,00',
        image: '/categories/padaria.webp',
      },
    ],
  },
  {
    key: 'padaria',
    label: 'Padaria',
    image: '/categories/padaria.webp',
    heading: 'Saindo do forno hoje',
    products: [
      {
        title: 'Cesta de padaria',
        shop: 'Padoca do 402',
        price: 'R$ 29,90',
        image: '/categories/padaria.webp',
      },
      {
        title: 'Salgados assados',
        shop: 'Sabores da Vila',
        price: 'R$ 22,00',
        image: '/categories/salgados.webp',
      },
    ],
  },
  {
    key: 'doces',
    label: 'Doces',
    image: '/categories/doces.webp',
    heading: 'Doces feitos por vizinhos',
    products: [
      {
        title: 'Caixa brigadeiros',
        shop: 'Doce Vizinha',
        price: 'R$ 28,00',
        image: '/categories/doces.webp',
      },
      {
        title: 'Açaí na tigela',
        shop: 'Estação Açaí · Bloco C',
        price: 'R$ 21,50',
        image: '/categories/acai.webp',
      },
    ],
  },
  {
    key: 'servicos',
    label: 'Serviços',
    image: '/categories/servicos.webp',
    heading: 'Talentos do condomínio',
    products: [
      {
        title: 'Pequenos reparos',
        shop: 'Carlos · Torre A',
        price: 'A combinar',
        image: '/categories/servicos.webp',
      },
      {
        title: 'Cuidados pet',
        shop: 'Pet da Júlia',
        price: 'R$ 45,00',
        image: '/categories/pets.webp',
      },
    ],
  },
];

const showcaseCategories = [
  { label: 'Bolos', image: '/categories/bolos.webp' },
  { label: 'Padaria', image: '/categories/padaria.webp' },
  { label: 'Doces', image: '/categories/doces.webp' },
  { label: 'Lanches', image: '/categories/lanches.webp' },
  { label: 'Refeições', image: '/categories/refeicoes.webp' },
  { label: 'Salgados', image: '/categories/salgados.webp' },
  { label: 'Pizzas', image: '/categories/pizzas.webp' },
  { label: 'Açaí', image: '/categories/acai.webp' },
  { label: 'Pets', image: '/categories/pets.webp' },
  { label: 'Beleza', image: '/categories/beleza.webp' },
  { label: 'Serviços', image: '/categories/servicos.webp' },
  { label: 'Desapego', image: '/categories/desapego.webp' },
];

const howSteps = [
  {
    number: '01',
    icon: KeyRound,
    title: 'Entre com o código do condomínio',
    text: 'Cada condomínio tem seu ambiente próprio. O morador cria a conta e acessa apenas as lojas e ofertas da sua comunidade.',
    snippetTitle: 'Acesso exclusivo por código',
    snippetMeta: 'Somente moradores cadastrados',
    snippetTone: 'yellow' as const,
    snippetIcon: Lock,
  },
  {
    number: '02',
    icon: Compass,
    title: 'Explore lojas, ofertas e feiras',
    text: 'Busque por categoria, veja quem está aberto agora, salve favoritos e descubra feiras digitais ou itens de desapego.',
    snippetTitle: 'Ateliê da Ana · Torre B',
    snippetMeta: 'Aberta agora · Retirada ou entrega',
    snippetTone: 'neutral' as const,
    snippetIcon: Store,
  },
  {
    number: '03',
    icon: MessageCircle,
    title: 'Monte o pedido e fale no WhatsApp',
    text: 'Personalize sabores, quantidades e preferência de entrega na torre. O pedido fica registrado e segue direto para o WhatsApp do vendedor.',
    snippetTitle: 'Pedido enviado no WhatsApp',
    snippetMeta: 'Pagamento e entrega direto com o vizinho',
    snippetTone: 'green' as const,
    snippetIcon: Check,
  },
];

const benefits = [
  {
    icon: UtensilsCrossed,
    title: 'Compre de quem está perto',
    text: 'Encontre bolos, pães, refeições, lanches e ofertas preparadas por pessoas da sua própria comunidade.',
  },
  {
    icon: Store,
    title: 'Monte sua loja em minutos',
    text: 'Organize fotos, preços, sabores, horários de funcionamento e acompanhe pedidos e avaliações em um painel próprio.',
  },
  {
    icon: CalendarHeart,
    title: 'Feiras digitais e ofertas',
    text: 'Participe de vitrines temporárias e campanhas do condomínio com muito mais visibilidade do que no grupo de mensagens.',
  },
  {
    icon: HeartHandshake,
    title: 'Desapego e serviços locais',
    text: 'Compartilhe o que não usa mais e encontre talentos e prestadores recomendados pelos seus vizinhos.*',
  },
];

const neighborhoodScenes = [
  {
    tone: 'butter' as const,
    pinIcon: UtensilsCrossed,
    pin: 'Café da manhã · Pertinho de casa',
    title: 'O pão quentinho pode vir do bloco ao lado.',
    text: 'Em vez de esperar frete caro de longe, abra o Elevadoor, encontre quem está assando hoje e combine a retirada ou entrega no seu apartamento.',
    photo: '/categories/padaria.webp',
    cardTitle: 'Forno da Vizinha',
    cardSubtitle: 'Pão de queijo e quitandas · Bloco A',
    cardFootLeft: 'Retirada às 8h ou entrega',
    cardFootRight: 'Aberta agora',
    cardStatusTone: 'green' as const,
  },
  {
    tone: 'blush' as const,
    pinIcon: Store,
    pin: 'Renda extra · Vitrine organizada',
    title: 'Seu talento merece sair do grupo de mensagens.',
    text: 'Chega de foto perdida no meio das conversas. No Elevadoor sua loja tem link próprio, cardápio sempre atualizado e histórico de pedidos.',
    photo: '/categories/bolos.webp',
    cardTitle: 'Ateliê da Ana',
    cardSubtitle: 'Bolos caseiros e sobremesas · Torre B',
    cardFootLeft: 'Link compartilhável',
    cardFootRight: '4,9 ★ avaliações',
    cardStatusTone: 'warm' as const,
  },
  {
    tone: 'sage' as const,
    pinIcon: Gift,
    pin: 'Boa vizinhança · Economia circular',
    title: 'O que não serve mais para você pode fazer o dia de alguém.',
    text: 'Publique itens para doação ou desapego com fotos e detalhes claros, aproximando moradores de um jeito leve e organizado.',
    photo: '/categories/desapego.webp',
    cardTitle: 'Livros & Brinquedos',
    cardSubtitle: 'Área de Desapego · Torre 2',
    cardFootLeft: 'Combinação direta',
    cardFootRight: 'Disponível hoje',
    cardStatusTone: 'green' as const,
  },
];

const condoBenefits = [
  {
    title: 'Ambiente exclusivo por condomínio',
    body: 'Cada condomínio conta com seu próprio espaço digital, com entrada restrita a moradores cadastrados via código de convite.',
  },
  {
    title: 'Menos ruído nos grupos de avisos',
    body: 'Divulgações de vendas, serviços e desapegos ganham um canal organizado, sem poluir a comunicação oficial do condomínio.',
  },
  {
    title: 'Gestão simples de lojas e categorias',
    body: 'A administração acompanha lojas, define quais categorias ficam habilitadas e pode apoiar feiras digitais da comunidade.',
  },
  {
    title: 'Mais valor para quem mora',
    body: 'Um benefício prático que fortalece o empreendedorismo local e incentiva convivência positiva entre vizinhos.',
  },
];

const roles = [
  { value: 'sindico', label: 'Síndico(a)' },
  { value: 'administradora', label: 'Administradora' },
  { value: 'morador', label: 'Morador(a)' },
  { value: 'outro', label: 'Outro' },
] as const;

type RoleValue = (typeof roles)[number]['value'];

const roleHints: Record<RoleValue, string> = {
  sindico: 'Mostramos como ativar o espaço exclusivo do seu condomínio de forma rápida e sem burocracia.',
  administradora: 'Temos modelo preparado para apresentar e implantar em um ou vários condomínios da sua carteira.',
  morador: 'Registre seu condomínio! Também enviamos um resumo pronto caso você queira sugerir à administração.',
  outro: 'Conte seu papel ou projeto e retornaremos pelo canal informado.',
};

const questions: [string, string][] = [
  [
    'O que é o Elevadoor?',
    'É uma plataforma digital criada para moradores comprarem, venderem, divulgarem serviços e compartilharem desapegos dentro do próprio condomínio, tudo em um ambiente organizado e exclusivo.',
  ],
  [
    'É preciso morar em um condomínio participante?',
    'Sim. O marketplace de cada condomínio é exclusivo para seus moradores, que criam conta e entram utilizando o código de convite disponibilizado pela administração.',
  ],
  [
    'Como funcionam pedidos, pagamentos e entregas?',
    'O morador escolhe os itens, personaliza opções e registra o pedido no Elevadoor. Em seguida, a conversa abre diretamente no WhatsApp do vendedor para confirmar disponibilidade, pagamento e entrega ou retirada no condomínio.',
  ],
  [
    'Como funciona para quem quer vender no condomínio?',
    'Qualquer morador pode abrir sua loja pelo menu da conta, cadastrar fotos, preços, formas de pagamento aceitas e acompanhar os pedidos e avaliações em um painel dedicado.',
  ],
  [
    'Meu condomínio ainda não participa. Posso indicar?',
    'Com certeza! Tanto síndicos e administradoras quanto moradores podem preencher o formulário desta página para iniciar o contato com nossa equipe.',
  ],
  [
    'Todos os recursos e categorias ficam disponíveis automaticamente?',
    'Algumas categorias, como serviços, moda e desapego, podem ser habilitadas ou ajustadas conforme as regras e preferências da administração de cada condomínio.',
  ],
];

export default function ConhecaPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<PreviewCategoryKey>('destaques');
  const [form, setForm] = useState<{
    name: string;
    condominium: string;
    contact: string;
    role: RoleValue;
    website: string;
  }>({
    name: '',
    condominium: '',
    contact: '',
    role: 'sindico',
    website: '',
  });
  const [sending, setSending] = useState(false);
  const [submitState, setSubmitState] = useState<'idle' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const currentPreview =
    previewCategories.find((item) => item.key === activeCategory) ?? previewCategories[0];

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setSubmitState('idle');
    setFeedback('');

    try {
      const response = await fetch('/api/interest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Não foi possível enviar. Confira os dados e tente novamente.');
      }
      setSubmitState('success');
      setFeedback('Interesse registrado! Nossa equipe entrará em contato pelo canal informado.');
      setForm({ name: '', condominium: '', contact: '', role: 'sindico', website: '' });
    } catch (error) {
      setSubmitState('error');
      setFeedback(
        error instanceof Error ? error.message : 'Falha ao enviar. Tente novamente em instantes.'
      );
    } finally {
      setSending(false);
    }
  }

  function jumpToContactWithRole(role: RoleValue) {
    setForm((prev) => ({ ...prev, role }));
    setSubmitState('idle');
    setFeedback('');
  }

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-shell lp-nav">
          <a className="lp-brand" href="#inicio" aria-label="Elevadoor, voltar ao início">
            elevadoor<span>.</span>
          </a>

          <nav className={menuOpen ? 'lp-links is-open' : 'lp-links'} aria-label="Menu principal">
            <a onClick={() => setMenuOpen(false)} href="#sobre">
              O Elevadoor
            </a>
            <a onClick={() => setMenuOpen(false)} href="#como-funciona">
              Como funciona
            </a>
            <a onClick={() => setMenuOpen(false)} href="#possibilidades">
              Possibilidades
            </a>
            <a onClick={() => setMenuOpen(false)} href="#condominios">
              Para condomínios
            </a>
            <a onClick={() => setMenuOpen(false)} href="#duvidas">
              Dúvidas
            </a>
            <a
              className="lp-mobile-access"
              onClick={() => setMenuOpen(false)}
              href="#contato"
            >
              Levar para meu condomínio <ArrowRight size={16} aria-hidden="true" />
            </a>
          </nav>

          <div className="lp-header-actions">
            <a className="lp-login" href="/">
              Entrar <ArrowUpRight size={15} aria-hidden="true" />
            </a>
            <a className="lp-header-cta" href="#contato">
              Levar para meu condomínio <ArrowRight size={15} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="lp-menu"
              aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <button
          type="button"
          className="lp-backdrop"
          aria-label="Fechar menu de navegação"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <main>
        {/* Hero */}
        <section id="inicio" className="lp-hero" aria-labelledby="hero-heading">
          <div className="lp-shell lp-hero-grid">
            <div className="lp-hero-copy">
              <span className="lp-hero-kicker">O marketplace exclusivo do seu condomínio</span>
              <h1 id="hero-heading">
                Seu condomínio tem de tudo. <em>Agora tem onde encontrar.</em>
              </h1>
              <p className="lp-hero-lead">
                Descubra uma nova maneira de comprar, vender e compartilhar dentro do seu
                condomínio. Lojas de vizinhos, ofertas da semana e desapegos em um só lugar — fora
                da bagunça dos grupos de mensagens.
              </p>

              <div className="lp-actions">
                <a className="lp-button lp-dark" href="#contato">
                  Levar para meu condomínio <ArrowRight size={18} aria-hidden="true" />
                </a>
                <a className="lp-button lp-outline" href="#como-funciona">
                  Ver como funciona
                </a>
              </div>

              <ul className="lp-trust-list" aria-label="Diferenciais principais">
                <li>
                  <Lock size={15} aria-hidden="true" />
                  Acesso restrito a moradores
                </li>
                <li>
                  <MessageCircle size={15} aria-hidden="true" />
                  Pedido direto no WhatsApp
                </li>
                <li>
                  <Store size={15} aria-hidden="true" />
                  Vitrine para empreendedores locais
                </li>
              </ul>
            </div>

            <div className="lp-visual">
              <div className="lp-stage">
                <div className="lp-orbit lp-orbit-one" aria-hidden="true" />
                <div className="lp-orbit lp-orbit-two" aria-hidden="true" />

                <div className="lp-float lp-float-top" aria-hidden="true">
                  <span className="lp-float-icon">
                    <MessageCircle size={17} />
                  </span>
                  <div>
                    <strong>Direto no WhatsApp</strong>
                    <small>Combine entrega ou retirada</small>
                  </div>
                </div>

                <div
                  className="lp-phone"
                  role="region"
                  aria-label="Prévia interativa do aplicativo Elevadoor"
                >
                  <div className="lp-phone-notch" aria-hidden="true" />
                  <div className="lp-phone-top">
                    <span className="lp-phone-brand">
                      elevadoor<span>.</span>
                    </span>
                    <div className="lp-phone-icons" aria-hidden="true">
                      <span className="lp-phone-icon-btn">
                        <Bell size={13} />
                      </span>
                      <span className="lp-phone-icon-btn">
                        <ShoppingBag size={13} />
                        <span className="lp-phone-cart-badge">2</span>
                      </span>
                    </div>
                  </div>

                  <div className="lp-phone-greeting">Bom dia, vizinho!</div>
                  <div className="lp-phone-title">Tudo de bom mora aqui.</div>

                  <div className="lp-phone-banner">
                    <div className="lp-phone-banner-copy">
                      <span>OFERTAS DA SEMANA</span>
                      <strong>Tem coisa boa pertinho!</strong>
                      <small>Feito por moradores</small>
                    </div>
                    <img
                      src="/illustrations/ofertas-semana.png"
                      alt=""
                      aria-hidden="true"
                      className="lp-phone-banner-art"
                      width={52}
                      height={52}
                    />
                  </div>

                  <div className="lp-phone-cats" role="tablist" aria-label="Categorias da prévia">
                    {previewCategories.map((cat) => {
                      const selected = cat.key === activeCategory;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          className={selected ? 'lp-phone-cat is-active' : 'lp-phone-cat'}
                          onClick={() => setActiveCategory(cat.key)}
                        >
                          <span className="lp-phone-cat-thumb">
                            <img src={cat.image} alt="" width={42} height={42} />
                          </span>
                          <span>{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lp-phone-section-row">
                    <strong>{currentPreview.heading}</strong>
                    <span>Ver tudo</span>
                  </div>

                  <div className="lp-mock-products" role="tabpanel" aria-live="polite">
                    {currentPreview.products.map((product) => (
                      <div className="lp-mock-card" key={product.title}>
                        <div className="lp-mock-media">
                          <img src={product.image} alt={product.title} width={62} height={62} />
                        </div>
                        <div className="lp-mock-body">
                          <strong>{product.title}</strong>
                          <small>{product.shop}</small>
                          <div className="lp-mock-price-row">
                            <b>{product.price}</b>
                            <span className="lp-mock-plus" aria-hidden="true">
                              <Plus size={12} strokeWidth={2.8} />
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="lp-phone-bottom" aria-hidden="true">
                    <div className="lp-phone-tab is-active">
                      <span>
                        <Home size={13} />
                      </span>
                      Início
                    </div>
                    <div className="lp-phone-tab">
                      <Compass size={13} />
                      Explorar
                    </div>
                    <div className="lp-phone-tab">
                      <ShoppingBag size={13} />
                      Pedidos
                    </div>
                    <div className="lp-phone-tab">
                      <UserRound size={13} />
                      Conta
                    </div>
                  </div>
                </div>

                <div className="lp-float lp-float-bottom" aria-hidden="true">
                  <span className="lp-float-icon warm">
                    <Star size={17} />
                  </span>
                  <div>
                    <strong>Feito por vizinhos</strong>
                    <small>Lojas avaliadas no prédio</small>
                  </div>
                </div>
              </div>

              <span className="lp-preview-hint">
                <Sparkles size={14} aria-hidden="true" />
                Toque nas categorias acima para explorar a vitrine
              </span>
            </div>
          </div>
        </section>

        {/* Sobre + Real Categories */}
        <section id="sobre" className="lp-section lp-intro" aria-labelledby="sobre-heading">
          <div className="lp-shell">
            <div className="lp-centered">
              <span className="lp-eyebrow">Mais perto, mais conectado</span>
              <h2 id="sobre-heading">
                Boas oportunidades podem estar <span>logo ao lado.</span>
              </h2>
              <p className="lp-intro-lead">
                Sabe aquele vizinho que prepara bolos incríveis? Ou alguém na torre ao lado que
                oferece exatamente o serviço que você procurava? Essas oportunidades já existem no
                seu condomínio — só faltava um espaço organizado para reunir tudo.
              </p>
              <p className="lp-intro-strong">
                O Elevadoor aproxima pessoas, valoriza talentos e facilita o dia a dia de quem vive
                na mesma comunidade.
              </p>
            </div>

            <div className="lp-category-grid" aria-label="Categorias disponíveis no Elevadoor">
              {showcaseCategories.map((category) => (
                <div className="lp-category-item" key={category.label}>
                  <div className="lp-category-art">
                    <img
                      src={category.image}
                      alt={category.label}
                      loading="lazy"
                      width={78}
                      height={78}
                    />
                  </div>
                  <span>{category.label}</span>
                </div>
              ))}
            </div>

            <p className="lp-category-note">
              * Algumas categorias, como serviços, moda e desapego, dependem de ativação pela
              administração do condomínio.
            </p>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="lp-section lp-how" aria-labelledby="como-heading">
          <div className="lp-shell">
            <div className="lp-section-heading">
              <div>
                <span className="lp-eyebrow">Simples do começo ao fim</span>
                <h2 id="como-heading">
                  Como funciona no <span>dia a dia.</span>
                </h2>
              </div>
              <p>
                Sem complicação e sem intermediários desnecessários: você descobre quem faz perto de
                casa e combina tudo em poucos toques.
              </p>
            </div>

            <div className="lp-steps-grid">
              {howSteps.map((step) => {
                const StepIcon = step.icon;
                const SnippetIcon = step.snippetIcon;
                return (
                  <article className="lp-step-card" key={step.number}>
                    <div>
                      <div className="lp-step-top">
                        <span className="lp-step-num">PASSO {step.number}</span>
                        <span className="lp-step-icon" aria-hidden="true">
                          <StepIcon size={20} strokeWidth={2} />
                        </span>
                      </div>
                      <div className="lp-step-copy" style={{ marginTop: 20 }}>
                        <h3>{step.title}</h3>
                        <p>{step.text}</p>
                      </div>
                    </div>

                    <div className="lp-step-snippet" aria-hidden="true">
                      <span
                        className={
                          step.snippetTone === 'neutral'
                            ? 'lp-snippet-badge'
                            : `lp-snippet-badge ${step.snippetTone}`
                        }
                      >
                        <SnippetIcon size={17} />
                      </span>
                      <div>
                        <strong>{step.snippetTitle}</strong>
                        <small>{step.snippetMeta}</small>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Possibilidades */}
        <section
          id="possibilidades"
          className="lp-section lp-features"
          aria-labelledby="possibilidades-heading"
        >
          <div className="lp-shell">
            <div className="lp-section-heading">
              <div>
                <span className="lp-eyebrow">Tudo em um só lugar</span>
                <h2 id="possibilidades-heading">
                  Um condomínio cheio <span>de possibilidades.</span>
                </h2>
              </div>
              <p>
                A vida acontece entre um apartamento e outro. O Elevadoor coloca essas descobertas
                ao alcance de todos os moradores.
              </p>
            </div>

            <div className="lp-feature-grid">
              {benefits.map((benefit, index) => {
                const Icon = benefit.icon;
                return (
                  <article className="lp-feature" key={benefit.title}>
                    <div className={`lp-feature-icon lp-feature-icon-${index}`} aria-hidden="true">
                      <Icon size={25} strokeWidth={1.9} />
                    </div>
                    <h3>{benefit.title}</h3>
                    <p>{benefit.text}</p>
                  </article>
                );
              })}
            </div>

            <p className="lp-disclaimer">
              * Recursos comunitários como desapego e categorias específicas são configurados
              conforme a política de cada condomínio.
            </p>
          </div>
        </section>

        {/* Um dia com o Elevadoor */}
        <section className="lp-section lp-story" aria-labelledby="historia-heading">
          <div className="lp-shell lp-story-layout">
            <div className="lp-story-heading">
              <span className="lp-eyebrow">Um dia com o Elevadoor</span>
              <h2 id="historia-heading">
                O melhor do condomínio não está só <span>nas áreas comuns.</span>
              </h2>
              <p>
                Está nas pessoas. Na receita que virou negócio, na indicação que resolveu um
                imprevisto e naquela oportunidade que você nem sabia que morava no mesmo prédio.
              </p>
              <a className="lp-story-link" href="#contato">
                Quero isso no meu condomínio <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            </div>

            <div className="lp-scenes">
              {neighborhoodScenes.map((scene) => {
                const PinIcon = scene.pinIcon;
                return (
                  <article className={`lp-scene lp-scene-${scene.tone}`} key={scene.title}>
                    <div className="lp-scene-copy">
                      <span className="lp-scene-pin">
                        <PinIcon size={14} aria-hidden="true" />
                        {scene.pin}
                      </span>
                      <h3>{scene.title}</h3>
                      <p>{scene.text}</p>
                    </div>

                    <div className="lp-scene-card" aria-hidden="true">
                      <div className="lp-scene-card-head">
                        <img
                          src={scene.photo}
                          alt=""
                          loading="lazy"
                          width={60}
                          height={60}
                          className="lp-scene-photo"
                        />
                        <div className="lp-scene-card-meta">
                          <strong>{scene.cardTitle}</strong>
                          <small>{scene.cardSubtitle}</small>
                        </div>
                      </div>
                      <div className="lp-scene-card-foot">
                        <span>{scene.cardFootLeft}</span>
                        <span
                          className={
                            scene.cardStatusTone === 'warm'
                              ? 'lp-scene-status warm'
                              : 'lp-scene-status'
                          }
                        >
                          {scene.cardFootRight}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Para Síndicos e Administradoras */}
        <section id="condominios" className="lp-section lp-condos" aria-labelledby="condos-heading">
          <div className="lp-shell">
            <div className="lp-condo-panel">
              <div className="lp-condo-intro">
                <span className="lp-eyebrow">Para síndicos e administradoras</span>
                <h2 id="condos-heading">
                  Uma comunidade mais conectada começa por <span>pequenas oportunidades.</span>
                </h2>
                <p>
                  Ofereça aos moradores um espaço digital exclusivo para valorizar empreendedores,
                  organizar o comércio interno e reduzir o excesso de anúncios nos grupos do
                  condomínio.
                </p>
                <a
                  className="lp-button lp-dark"
                  href="#contato"
                  onClick={() => jumpToContactWithRole('sindico')}
                >
                  Quero o Elevadoor no meu condomínio <ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>

              <div className="lp-condo-benefits">
                {condoBenefits.map((item) => (
                  <article className="lp-condo-benefit" key={item.title}>
                    <span className="lp-condo-check" aria-hidden="true">
                      <Check size={17} strokeWidth={2.5} />
                    </span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Contato / Formulário */}
        <section id="contato" className="lp-section lp-contact" aria-labelledby="contato-heading">
          <div className="lp-shell lp-contact-grid">
            <div className="lp-contact-copy">
              <span className="lp-eyebrow">Faça parte</span>
              <h2 id="contato-heading">
                Seu condomínio pode ser <span>o próximo.</span>
              </h2>
              <p>
                Mais proximidade, novas oportunidades e uma maneira mais leve de viver em
                comunidade. Conte para a gente onde você quer levar o Elevadoor.
              </p>

              <ol className="lp-next-steps">
                <li>
                  <span>1</span>
                  Conversa rápida pelo canal que você preferir para entender o seu condomínio.
                </li>
                <li>
                  <span>2</span>
                  Criação do ambiente exclusivo e definição das categorias com a administração.
                </li>
                <li>
                  <span>3</span>
                  Código de convite pronto para compartilhar com moradores e empreendedores locais.
                </li>
              </ol>

              <div className="lp-contact-mark">
                <Building2 size={20} aria-hidden="true" />
                Seu condomínio. Sua comunidade.
              </div>
            </div>

            <div className="lp-form">
              {submitState === 'success' ? (
                <div className="lp-success-card" role="status">
                  <span className="lp-success-icon" aria-hidden="true">
                    <CheckCircle2 size={28} />
                  </span>
                  <h3>Recebemos o seu interesse!</h3>
                  <p>{feedback}</p>
                  <button
                    type="button"
                    className="lp-button lp-outline"
                    onClick={() => {
                      setSubmitState('idle');
                      setFeedback('');
                    }}
                  >
                    Indicar outro condomínio
                  </button>
                </div>
              ) : (
                <form onSubmit={submit} style={{ display: 'contents' }}>
                  <div className="lp-form-header">
                    <h3>Quero levar o Elevadoor</h3>
                    <p>Preencha seus dados e retornaremos pelo canal informado.</p>
                  </div>

                  <fieldset className="lp-role-fieldset">
                    <legend>Você é...</legend>
                    <div className="lp-role-grid" role="radiogroup" aria-label="Seu perfil">
                      {roles.map((option) => {
                        const selected = form.role === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={selected ? 'lp-role-pill is-selected' : 'lp-role-pill'}
                            onClick={() => setForm((prev) => ({ ...prev, role: option.value }))}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="lp-role-hint">{roleHints[form.role]}</p>
                  </fieldset>

                  <label className="lp-field">
                    Seu nome
                    <input
                      name="name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={90}
                      autoComplete="name"
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      placeholder="Ex.: Maria Oliveira"
                    />
                  </label>

                  <label className="lp-field">
                    Nome do condomínio
                    <input
                      name="condominium"
                      type="text"
                      required
                      minLength={2}
                      maxLength={140}
                      value={form.condominium}
                      onChange={(event) => setForm({ ...form, condominium: event.target.value })}
                      placeholder="Ex.: Residencial Parque das Flores"
                    />
                  </label>

                  <label className="lp-field">
                    WhatsApp ou e-mail
                    <input
                      name="contact"
                      type="text"
                      required
                      minLength={6}
                      maxLength={180}
                      value={form.contact}
                      onChange={(event) => setForm({ ...form, contact: event.target.value })}
                      placeholder="Ex.: (11) 99999-9999 ou seu@email.com"
                    />
                  </label>

                  <div className="lp-honeypot" aria-hidden="true">
                    <label>
                      Website
                      <input
                        name="website"
                        autoComplete="off"
                        tabIndex={-1}
                        value={form.website}
                        onChange={(event) => setForm({ ...form, website: event.target.value })}
                      />
                    </label>
                  </div>

                  {submitState === 'error' && feedback && (
                    <div className="lp-alert lp-alert-error" role="alert">
                      <AlertCircle size={18} aria-hidden="true" />
                      <span>{feedback}</span>
                    </div>
                  )}

                  <button
                    className="lp-button lp-dark lp-submit"
                    disabled={sending}
                    type="submit"
                  >
                    {sending ? 'Enviando...' : 'Quero levar o Elevadoor'}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>

                  <p className="lp-privacy">
                    Seus dados serão usados apenas para responder à sua solicitação de contato.
                    Saiba mais na{' '}
                    <a href="/politica-de-privacidade">Política de Privacidade</a>.
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Perguntas Frequentes */}
        <section id="duvidas" className="lp-section lp-faq" aria-labelledby="faq-heading">
          <div className="lp-shell lp-faq-grid">
            <div className="lp-faq-intro">
              <span className="lp-eyebrow">Perguntas frequentes</span>
              <h2 id="faq-heading">
                Ainda tem <span>alguma dúvida?</span>
              </h2>
              <p>
                Reunimos as respostas mais comuns de moradores, vendedores e síndicos que estão
                conhecendo o Elevadoor.
              </p>
              <a className="lp-faq-help-link" href="/ajuda">
                Acessar a Central de Ajuda <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>

            <div className="lp-faq-list">
              {questions.map(([question, answer], index) => (
                <details key={question} open={index === 0}>
                  <summary>
                    {question}
                    <ChevronDown size={19} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-shell">
          <div className="lp-footer-top">
            <div className="lp-footer-brand">
              <a className="lp-brand" href="#inicio" aria-label="Elevadoor, voltar ao topo">
                elevadoor<span>.</span>
              </a>
              <p>O melhor da vizinhança em um só lugar.</p>
            </div>

            <div className="lp-footer-links">
              <a href="#sobre">O Elevadoor</a>
              <a href="#como-funciona">Como funciona</a>
              <a href="#condominios">Para condomínios</a>
              <a href="#contato">Contato</a>
              <a href="/ajuda">Ajuda</a>
              <a href="/">Entrar</a>
              <a href="/politica-de-privacidade">Política de Privacidade</a>
              <a href="/termos-de-uso">Termos de Uso</a>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <small>© {new Date().getFullYear()} Elevadoor. Todos os direitos reservados.</small>
            <small>Marketplace exclusivo para condomínios participantes.</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
