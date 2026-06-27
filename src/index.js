#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { findOpportunities, getPlugin, listPresets } from './api.js';
import { renderOpportunities, renderPlugin, renderPresets } from './render.js';

function errorResult(label, err) {
  return {
    isError: true,
    content: [
      { type: 'text', text: `${label}: ${err instanceof Error ? err.message : String(err)}` },
    ],
  };
}

const server = new McpServer({
  name: 'wpgoldmine',
  version: '0.1.0',
});

server.registerTool(
  'list_opportunity_presets',
  {
    title: 'List plugin opportunity presets',
    description:
      'List the named opportunity presets (e.g. abandoned-plugins, low-rated-popular, beatable-niche) you can pass to find_plugin_opportunities. Each preset is a curated query over the WordPress.org plugin directory for commercially takeable plugins. Powered by wpgoldmine.io.',
    inputSchema: {},
  },
  async () => {
    try {
      const payload = await listPresets();
      return {
        content: [{ type: 'text', text: renderPresets(payload) }],
        structuredContent: payload,
      };
    } catch (err) {
      return errorResult('Could not list presets', err);
    }
  }
);

server.registerTool(
  'find_plugin_opportunities',
  {
    title: 'Find WordPress plugin opportunities',
    description:
      'Find WordPress (or WooCommerce) plugins that are commercial opportunities — large, established user bases paired with abandonment, low ratings, or poor support, i.e. plugins you could realistically replace or out-build. Use a `preset` for a curated angle, and/or narrow by `tag` (niche), install range, and max rating. Returns a ranked, capped list with opportunity scores. Powered by wpgoldmine.io.',
    inputSchema: {
      preset: z
        .string()
        .optional()
        .describe('A preset key from list_opportunity_presets (e.g. "abandoned-plugins"). Composes with `tag`.'),
      tag: z
        .string()
        .max(100)
        .optional()
        .describe('Narrow to a niche by WordPress.org tag/slug, e.g. "seo", "forms", "backup".'),
      ecosystem: z
        .enum(['wordpress', 'woocommerce'])
        .optional()
        .describe('Which catalog to search. Defaults to wordpress.'),
      min_installs: z.number().int().min(0).optional().describe('Minimum active installs.'),
      max_installs: z.number().int().min(0).optional().describe('Maximum active installs (exclusive).'),
      max_rating: z
        .number()
        .min(0)
        .max(100)
        .optional()
        .describe('Maximum rating on a 0-100 scale (lower = more dissatisfied users).'),
      limit: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe('Max results. Requires WPGOLDMINE_API_KEY; the free tier is capped at 10.'),
    },
  },
  async (args) => {
    try {
      const payload = await findOpportunities(args);
      return {
        content: [{ type: 'text', text: renderOpportunities(payload) }],
        structuredContent: payload,
      };
    } catch (err) {
      return errorResult('Opportunity search failed', err);
    }
  }
);

server.registerTool(
  'get_plugin',
  {
    title: 'Get plugin opportunity detail',
    description:
      'Get the opportunity snapshot for one plugin by its WordPress.org slug: installs, rating, last-updated, support resolution, and opportunity/abandonment/monetization scores. Powered by wpgoldmine.io.',
    inputSchema: {
      slug: z.string().describe('The plugin slug, e.g. "easy-google-fonts".'),
    },
  },
  async ({ slug }) => {
    try {
      const payload = await getPlugin(slug);
      return {
        content: [{ type: 'text', text: renderPlugin(payload) }],
        structuredContent: payload,
      };
    } catch (err) {
      return errorResult('Could not fetch plugin', err);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
