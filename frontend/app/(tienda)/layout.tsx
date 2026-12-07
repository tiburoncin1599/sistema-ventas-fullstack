import Navbar from '@/components/Navbar';
import Footer from '@/components/tienda/Footer';
import AsistenteFlotante from '@/components/tienda/AsistenteFlotante';
import { PromocionesProvider } from '@/components/tienda/PromocionesProvider';

export default function TiendaLayout({ children }: { children: React.ReactNode }) {
  return (
    <PromocionesProvider>
      <Navbar />
      {children}
      <Footer />
      <AsistenteFlotante />
    </PromocionesProvider>
  );
}
