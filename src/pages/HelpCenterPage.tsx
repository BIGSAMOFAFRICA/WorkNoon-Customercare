import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Mail,
  MessageSquare,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import type { FaqItem, HelpArticle, PortalPage } from '../types/portal';

interface HelpCenterPageProps {
  articles: HelpArticle[];
  faqs: FaqItem[];
  onNavigate: (page: PortalPage) => void;
}

export function HelpCenterPage({
  articles,
  faqs,
  onNavigate,
}: HelpCenterPageProps) {
  const [query, setQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);
  const [expandedArticleId, setExpandedArticleId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredArticles = articles.filter(
    (art) =>
      !normalizedQuery ||
      art.title.toLowerCase().includes(normalizedQuery) ||
      art.summary.toLowerCase().includes(normalizedQuery) ||
      art.category.toLowerCase().includes(normalizedQuery)
  );

  const filteredFaqs = faqs.filter(
    (faq) =>
      !normalizedQuery ||
      faq.question.toLowerCase().includes(normalizedQuery) ||
      faq.answer.toLowerCase().includes(normalizedQuery) ||
      faq.category.toLowerCase().includes(normalizedQuery)
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Help Center"
        description="Search refund policies, payout timelines, and step-by-step troubleshooting guides."
        action={
          <Button onClick={() => onNavigate('submit-refund')}>
            <RotateCcw className="h-4 w-4" />
            <span>Request a Refund</span>
          </Button>
        }
      />

      {/* Search Bar */}
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help articles and FAQs (e.g. payout, damaged, duplicate)..."
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-[#0F172A] shadow-xs placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      {/* Knowledge Base Articles */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#0F172A]">
          Refund &amp; Support Guides
        </h2>

        {filteredArticles.length === 0 ? (
          <Card className="py-8 text-center">
            <p className="text-sm text-slate-600">
              No guides matched "{query}".
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredArticles.map((article) => {
              const isExpanded = expandedArticleId === article.id;
              return (
                <Card key={article.id} className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600">
                        <BookOpen className="h-3.5 w-3.5" />
                        {article.category}
                      </span>
                      <span className="text-slate-400">{article.readTime}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0F172A]">
                      {article.title}
                    </h3>
                    <p className="text-sm text-slate-600">{article.summary}</p>
                  </div>

                  {isExpanded && (
                    <ol className="space-y-2 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-700 list-decimal list-inside">
                      {article.steps.map((step, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedArticleId(isExpanded ? null : article.id)
                      }
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      {isExpanded ? 'Hide steps' : 'Read quick steps →'}
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Full FAQ Accordion */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#0F172A]">
          Frequently Asked Questions
        </h2>

        {filteredFaqs.length === 0 ? (
          <Card className="py-8 text-center">
            <p className="text-sm text-slate-600">
              No FAQs matched "{query}".
            </p>
          </Card>
        ) : (
          <Card padding="none" className="divide-y divide-slate-100 overflow-hidden">
            {filteredFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="px-6 py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                        {faq.category}
                      </span>
                      <p className="text-sm font-semibold text-[#0F172A]">
                        {faq.question}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </Card>
        )}
      </section>

      {/* Support Escalation Card */}
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Still need assistance from a specialist?
          </h3>
          <p className="text-sm text-slate-600">
            Our customer care team responds within 2 hours for Worknoon Plus members.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Button variant="secondary" onClick={() => onNavigate('my-requests')}>
            <MessageSquare className="h-4 w-4" />
            <span>Check Request Status</span>
          </Button>
          <Button onClick={() => onNavigate('submit-refund')}>
            <Mail className="h-4 w-4" />
            <span>Start Refund Claim</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
