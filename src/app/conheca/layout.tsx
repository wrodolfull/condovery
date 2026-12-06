import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Conheça o Elevadoor | O marketplace exclusivo do seu condomínio',
  description:
    'Seu condomínio tem de tudo. Agora tem onde encontrar. Descubra como moradores compram, vendem, compartilham desapegos e fortalecem a vizinhança com o Elevadoor.',
  openGraph: {
    title: 'Elevadoor — Seu condomínio tem de tudo. Agora tem onde encontrar.',
    description:
      'O marketplace exclusivo do seu condomínio para comprar dos vizinhos, divulgar sua loja e combinar pedidos direto pelo WhatsApp.',
    type: 'website',
    locale: 'pt_BR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Conheça o Elevadoor | O melhor da vizinhança em um só lugar',
    description:
      'Compre, venda e compartilhe oportunidades dentro do seu condomínio com o Elevadoor.',
  },
};

export default function ConhecaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
