import worlds from "../content/worlds.json" with { type: "json" };
import roleplay from "../content/roleplay.json" with { type: "json" };
import campaigns from "../content/campaigns.json" with { type: "json" };

const collections = [worlds, roleplay, campaigns];
export const games = collections.flatMap((collection) => collection.games);
export const seedArticles = () =>
  collections.flatMap((collection) => collection.articles);
export const categories = ["Review", "Guide", "Comparison", "Feature", "News"];
export const categoryLabels = {
  Review: "Reviews",
  Guide: "Guides",
  Comparison: "Comparisons",
  Feature: "Features",
  News: "News",
};
