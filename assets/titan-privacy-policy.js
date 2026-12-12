import { Component } from '@theme/component';

/** @extends {Component<{navigation: HTMLElement, links: HTMLUListElement, policy: HTMLElement}>} */
class TitanPrivacyPolicy extends Component {
  requiredRefs = ['navigation', 'links', 'policy'];

  connectedCallback() {
    super.connectedCallback();
    this.#indexTopics();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#indexTopics();
  }

  #indexTopics() {
    const { navigation, links, policy } = this.refs;
    // Keep Shopify's HTML intact, including nested lists, tables and existing deep links.
    const headings = Array.from(policy.querySelectorAll('h1, h2, h3, h4')).filter(
      (node) => node.textContent.trim() && !node.closest('table, [hidden], [aria-hidden="true"]')
    );
    const topics = ['H1', 'H2', 'H3', 'H4']
      .map((tag) => headings.filter((heading) => heading.tagName === tag))
      .find((group) => group.length > 1);

    links.replaceChildren();
    navigation.hidden = !topics;
    this.classList.toggle('titan-privacy__layout--single', !topics);
    if (!topics) return;

    for (const [index, heading] of topics.entries()) {
      if (!heading.id) heading.id = `${this.id}-topic-${index + 1}`;
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
      heading.classList.add('titan-privacy__title');
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(heading.id);
      link.textContent = heading.textContent.trim();
      item.append(link);
      links.append(item);
    }
  }
}

if (!customElements.get('titan-privacy-policy')) customElements.define('titan-privacy-policy', TitanPrivacyPolicy);
