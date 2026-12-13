import { Sun } from './brand';
import { CampaignMedia, StoreConceptMedia } from './editorial-media';
import controls from './controls.module.css';
import styles from './home-sections.module.css';
import { storefrontBrand } from '../config/storefront-brand';

export function Hero() {
  return <section className={styles.hero} aria-labelledby="campaign-title">
    <CampaignMedia/>
    <div className={styles.heroShade}/>
    <div className={styles.heroContent}>
      <p className={styles.heroEyebrow}><Sun/>{storefrontBrand.copy.heroEyebrow}</p>
      <h1 id="campaign-title">{storefrontBrand.copy.heroTitle}<br/><em>{storefrontBrand.copy.heroTitleEmphasis}</em></h1>
      <p className={styles.heroDescription}>{storefrontBrand.copy.heroDescription}</p>
      <a className={`${controls.button} ${controls.light}`} href="#colecao">Ver coleção</a>
    </div>
    <p className={styles.heroProvenance}>{storefrontBrand.assets.campaign.caption}</p>
    <p className={styles.heroCaption}>{storefrontBrand.copy.campaignCaption}</p>
  </section>;
}

export function CategoryStrip() {
  return <div className={styles.categoryStrip}><Sun/><span>Moda praia</span><Sun/><span>Roupas e acessórios</span><Sun/><span>Pratas</span></div>;
}

export function About() {
  return <section className={styles.about} id="sobre" aria-labelledby="about-title">
    <figure className={styles.storeMedia}>
      <StoreConceptMedia/>
      <figcaption>{storefrontBrand.copy.storeIllustrationCaption}</figcaption>
    </figure>
    <div className={styles.aboutContent}>
      <p className={styles.aboutEyebrow}>{storefrontBrand.location.short.toLocaleUpperCase('pt-BR')}</p>
      <h2 id="about-title">{storefrontBrand.copy.aboutHeadingPrefix}<br/>{storefrontBrand.name}.</h2>
      <p>{storefrontBrand.copy.aboutDescription}</p>
      <p>{storefrontBrand.copy.aboutValues}</p>
      <a className={`${controls.button} ${controls.light}`} href="#colecao">Ver produtos</a>
    </div>
  </section>;
}

export function Newsletter() {
  return <section className={styles.newsletter} aria-labelledby="newsletter-title">
    <Sun className={styles.newsletterSun}/>
    <div className={styles.newsletterCopy}><p className={controls.eyebrow}>{storefrontBrand.copy.newsletterEyebrow}</p><h2 id="newsletter-title">{storefrontBrand.copy.newsletterTitle}</h2><p>{storefrontBrand.copy.newsletterDescription}</p></div>
    <form className={styles.newsletterForm} aria-describedby="newsletter-demo">
      <fieldset disabled><legend className="sr-only">{storefrontBrand.copy.newsletterDemoLegend}</legend><label className="sr-only" htmlFor="newsletter-email">Seu e-mail</label><input id="newsletter-email" type="email" placeholder="Seu e-mail" autoComplete="email"/><button type="button" className={`${controls.button} ${controls.primary}`} disabled>{storefrontBrand.copy.newsletterSubmitLabel}</button></fieldset>
      <p id="newsletter-demo">{storefrontBrand.copy.newsletterUnavailableNotice}</p>
    </form>
  </section>;
}
