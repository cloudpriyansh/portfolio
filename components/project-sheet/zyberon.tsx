import {
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  Compass,
  Headset,
  Images,
  LayoutTemplate,
  Megaphone,
  MessagesSquare,
  PackageCheck,
} from 'lucide-react';
import styles from './sheet.module.css';

const workflows = [
  {
    title: 'AI Customer Support',
    Icon: Headset,
    description:
      'Email arrives through IMAP polling and social DMs through Meta webhooks. An n8n workflow gives both the same structure. Gemini identifies intent and sentiment, extracts order numbers and product names, and uses Shopify order data to draft a branded HTML reply.',
    detail:
      'High-confidence replies go out automatically. A virtual assistant reviews uncertain replies, and the team handles low-confidence cases. For returns, the workflow checks the return window, routes defective and non-defective items for approval and records each status change.',
  },
  {
    title: 'AI Page Builder',
    Icon: LayoutTemplate,
    description:
      'A seller pastes a product or competitor URL. The workflow extracts the title, description, price, images, variants, colors and sizes. Gemini writes the title, search description and page copy in the store’s voice.',
    detail:
      'Nano Banana creates lifestyle images, close-ups and variant shots. After storing the product data and assets, the workflow uses the Shopify Admin API to save a draft or publish the product.',
  },
  {
    title: 'AI Meta Ads Generator',
    Icon: Megaphone,
    description:
      'The seller picks a Shopify product, target audience, countries, budget, number of ad sets and ads per set. They can supply reference images or choose an image source. Gemini analyzes the inputs and writes the primary text, headlines and descriptions for Meta.',
    detail:
      'Nano Banana creates image variations and Supabase stores them. The Meta Marketing API creates the campaign, ad sets and ads in a paused state so the seller can review them before launch.',
  },
  {
    title: 'AI Social Media Scheduler',
    Icon: CalendarDays,
    description:
      'Sellers can upload a post or generate 30 days of captions and lifestyle images from products. Each post has a platform, publish mode, image source, caption, product link and time.',
    detail:
      'Every minute, n8n checks for posts that are due and publishes them to Facebook, Instagram or both through the Meta Graph API. A calendar distinguishes drafts, scheduled posts, successful posts and failures.',
  },
  {
    title: 'AI Profit Calculator',
    Icon: ChartNoAxesCombined,
    description:
      'Scheduled workflows sync orders, refunds, discounts and Meta ad spend. The calculation applies the store’s cost of goods sold, payment and card fees, taxes, currency and time zone to show what remains from sales.',
    detail:
      'The dashboard breaks profit down by month, year and product. Sellers can adjust a daily record when a cost changes outside Shopify.',
  },
  {
    title: 'Product Validator',
    Icon: PackageCheck,
    description:
      'An n8n workflow groups Shopify sales by product and checks the totals against thresholds the seller sets. It can factor in the cost of goods when a product carries more risk.',
    detail:
      'A threshold crossing triggers a Slack alert. Sellers can also have Shopify move the product to draft until they approve it.',
  },
  {
    title: 'AI Ad Maker',
    Icon: Images,
    description:
      'A Shopify URL or a manual product brief can produce up to 50 image ads. Inspired Ads analyzes the style of reference creatives. Deep Research develops new angles and visual concepts from the product details.',
    detail:
      'Generation runs in background jobs. WebSocket updates show progress while the workflow stores each creative and its metadata.',
  },
  {
    title: 'AI Smart Reply',
    Icon: MessagesSquare,
    description:
      'A verified n8n webhook receives Facebook and Instagram comments and DMs. Each interaction maps to the correct store’s brand settings, moderation rules and encrypted Meta credentials. Gemini chooses a tool to reply, save a draft, hide abuse or direct a customer to support by email.',
    detail:
      'For public comments, the agent reads the surrounding sentence before acting on a flagged word. That helps it distinguish a product comparison from abuse.',
  },
  {
    title: 'AI Strategic Agent',
    Icon: Compass,
    description:
      'The agent combines store performance with market positioning and competitor signals. It prepares a report on brand performance, product positioning and growth opportunities, with suggested next steps for the seller.',
  },
];

export function ZyberonWorkflows() {
  return (
    <div className={styles.workflows}>
      {workflows.map(({ title, Icon, description, detail }, i) => (
        <details key={title} open={i === 0}>
          <summary>
            <Icon aria-hidden size={21} strokeWidth={1.65} />
            {title}
            <ChevronDown aria-hidden size={19} />
          </summary>
          <p>{description}</p>
          {detail && <p>{detail}</p>}
        </details>
      ))}
    </div>
  );
}
