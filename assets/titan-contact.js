import { Component } from '@theme/component';

/**
 * Keeps unrelated order numbers out of Shopify contact submissions.
 * CSS owns field visibility, including when JavaScript is unavailable.
 *
 * @extends {Component<{ category: HTMLSelectElement, orderNumber: HTMLInputElement }>}
 */
class TitanContact extends Component {
  requiredRefs = ['category', 'orderNumber'];

  connectedCallback() {
    super.connectedCallback();
    this.updateCategory();
  }

  updatedCallback() {
    super.updatedCallback();
    this.updateCategory();
  }

  /** Synchronizes the order input on connect, section updates and category changes. */
  updateCategory() {
    const { category, orderNumber } = this.refs;
    const orderRelated = category.selectedOptions[0]?.hasAttribute('data-order-related') ?? false;

    // Retain typed values when switching topics, but only submit relevant fields.
    orderNumber.disabled = !orderRelated;
  }
}

if (!customElements.get('titan-contact-component')) {
  customElements.define('titan-contact-component', TitanContact);
}
