import { InformationPage } from '../../ui/information-page';
import { storefrontBrand } from '../../config/storefront-brand';

export default function ContactPage() {
  return <InformationPage title="Contato"><p>{storefrontBrand.copy.contactLocation}</p><p>{storefrontBrand.copy.contactAvailability}</p></InformationPage>;
}
