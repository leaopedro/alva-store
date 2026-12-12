import { InformationPage } from '../../ui/information-page';
import { storefrontBrand } from '../../config/storefront-brand';

export default function DeliveryPage() {
  return <InformationPage title="Entregas e trocas"><p>Os prazos de entrega e as condições de troca serão informados na abertura da loja online.</p><p>{storefrontBrand.copy.deliveryIllustrativeNotice}</p></InformationPage>;
}
