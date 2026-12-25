const pkg = require("./package");

module.exports = {
  webpackConfig: {
    output: {
      publicPath: `/static/${pkg.name}/${process.env.VERSION || pkg.version}/`,
    },
  },
  apiPath: "server",

  /* use https://admin.bro-js.ru/ to create config, navigations and features */
  navigations: {
    "dot.main": "/dot",
  },
  features: {
    dot: {
      habits: { value: "true" },
      board: { value: "true" },
      resources: { value: "true" },
      chat: { value: "true" },
    },
  },
  config: {
    "dot.api": "http://localhost:3001/api/",
  },
  // Укажите путь к кастомному HTML-шаблону для prom-режима или оставьте undefined
  // htmlTemplatePath: undefined,
};
