import { history, Link, useLocation } from '@umijs/max';
import React from 'react';
import { useI18n } from '@/hooks/useI18n';
import { products } from '../data';
import BrandMark from './BrandMark';

const SiteFooter: React.FC = () => {
  const { pathname } = useLocation();
  const t = useI18n();

  const handleHomeSectionNavigation = (
    event: React.MouseEvent<HTMLAnchorElement>,
    to: string,
  ) => {
    if (pathname !== '/') {
      return;
    }

    event.preventDefault();
    history.push(to);
    document
      .getElementById(to.slice(2))
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="site-footer">
      <div className="site-footer__main">
        <section className="site-footer__intro">
          <BrandMark imageSrc={'/images/logo.png'} />
          <p>{t('website.footer.introduction')}</p>
        </section>
        <section>
          <h2>{t('website.footer.productSeries')}</h2>
          <ul>
            {products.slice(0, 5).map((product) => (
              <li key={product.slug}>
                <Link to={`/products/${product.slug}`}>{product.name}</Link>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t('website.footer.quickNavigation')}</h2>
          <ul>
            <li>
              <Link
                onClick={(event) =>
                  handleHomeSectionNavigation(event, '/#about')
                }
                to="/#about"
              >
                {t('website.navigation.about')}
              </Link>
            </li>
            <li>
              <Link to="/products">{t('website.navigation.products')}</Link>
            </li>
            <li>
              <Link
                onClick={(event) =>
                  handleHomeSectionNavigation(event, '/#cases')
                }
                to="/#cases"
              >
                {t('website.navigation.cases')}
              </Link>
            </li>
            <li>
              <Link
                onClick={(event) =>
                  handleHomeSectionNavigation(event, '/#advantages')
                }
                to="/#advantages"
              >
                {t('website.navigation.advantages')}
              </Link>
            </li>
            <li>
              <Link
                onClick={(event) =>
                  handleHomeSectionNavigation(event, '/#contact')
                }
                to="/#contact"
              >
                {t('website.navigation.contact')}
              </Link>
            </li>
          </ul>
        </section>
        <section className="site-footer__contact">
          <h2>{t('website.footer.contactInformation')}</h2>
          <ul>
            <li>{t('website.footer.phone')}</li>
            <li>{t('website.footer.email')}</li>
            <li>{t('website.footer.address')}</li>
            <li>{t('website.footer.hours')}</li>
          </ul>
        </section>
      </div>
      <div className="site-footer__bottom">
        <span>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
            }}
          >
            {t('website.footer.copyright')}
          </a>
          {/*｜*/}
          {/*<a*/}
          {/*  href="https://beian.miit.gov.cn/"*/}
          {/*  target="_blank"*/}
          {/*  rel="noopener noreferrer"*/}
          {/*  className="jsx-3066022125 copyright-icp-text"*/}
          {/*>*/}
          {/*  粤ICP备2025399213号-1*/}
          {/*</a>*/}
        </span>
        <span></span>
      </div>
    </footer>
  );
};

export default SiteFooter;
