// Node + Express. Register it before every other route.
import express from 'express';
import { expressMiddleware } from 'bein-hashmashot/server';

const app = express();
app.use(expressMiddleware({ city: 'bnei-brak', siteName: 'שם האתר', exclude: ['/webhooks'] }));
app.get('/', (req, res) => res.send('שלום'));
app.listen(3000);
