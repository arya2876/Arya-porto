import NavMenu from './NavMenu';
import Footer from './Footer';
import ContourCanvas from '../fx/ContourCanvas';

/**
 * Layout Component - latar garis kontur, navbar, isi halaman, dan footer
 */
const Layout = ({ children }) => (
  <>
    <ContourCanvas page />
    <NavMenu />
    <main>{children}</main>
    <Footer />
  </>
);

export default Layout;
