import { Sun } from './brand';
import { CampaignMedia, StoreConceptMedia } from './editorial-media';
import controls from './controls.module.css';
import styles from './home-sections.module.css';

export function Hero() {
  return <section className={styles.hero} aria-labelledby="campaign-title">
    <CampaignMedia/>
    <div className={styles.heroShade}/>
    <div className={styles.heroContent}>
      <p className={styles.heroEyebrow}><Sun/>NOVA COLEÇÃO</p>
      <h1 id="campaign-title">Verão<br/><em>no Rosa.</em></h1>
      <p className={styles.heroDescription}>Biquínis, roupas, pratas e acessórios para os dias de sol.</p>
      <a className={`${controls.button} ${controls.light}`} href="#colecao">Ver coleção</a>
    </div>
    <p className={styles.heroProvenance}>Imagem conceitual · demonstração</p>
    <p className={styles.heroCaption}>PRAIA DO ROSA · SC</p>
  </section>;
}

export function CategoryStrip() {
  return <div className={styles.categoryStrip}><Sun/><span>Moda praia</span><Sun/><span>Roupas e acessórios</span><Sun/><span>Pratas</span></div>;
}

export function About() {
  return <section className={styles.about} id="sobre" aria-labelledby="about-title">
    <figure className={styles.storeMedia}>
      <StoreConceptMedia/>
      <figcaption>Ilustração conceitual · não é uma foto da loja ALVA.</figcaption>
    </figure>
    <div className={styles.aboutContent}>
      <p className={styles.aboutEyebrow}>PRAIA DO ROSA, SC</p>
      <h2 id="about-title">Oi, somos<br/>a ALVA.</h2>
      <p>Uma loja de roupas, biquínis, acessórios e pratas na Praia do Rosa.</p>
      <p>Gostamos de cores, estampas e peças que dão para usar na praia e no dia a dia.</p>
      <a className={`${controls.button} ${controls.light}`} href="#colecao">Ver produtos</a>
    </div>
  </section>;
}

export function Newsletter() {
  return <section className={styles.newsletter} aria-labelledby="newsletter-title">
    <Sun className={styles.newsletterSun}/>
    <div className={styles.newsletterCopy}><p className={controls.eyebrow}>FIQUE POR DENTRO</p><h2 id="newsletter-title">Novidades da ALVA</h2><p>Receba novidades e avisos de novas coleções.</p></div>
    <form className={styles.newsletterForm} aria-describedby="newsletter-demo">
      <fieldset disabled><legend className="sr-only">Newsletter de demonstração</legend><label className="sr-only" htmlFor="newsletter-email">Seu e-mail</label><input id="newsletter-email" type="email" placeholder="Seu e-mail" autoComplete="email"/><button type="button" className={`${controls.button} ${controls.primary}`} disabled>Quero receber</button></fieldset>
      <p id="newsletter-demo">Demonstração · cadastro indisponível. Não envia e-mails.</p>
    </form>
  </section>;
}
