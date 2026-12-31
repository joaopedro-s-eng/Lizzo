-- As duas lojas compartilham IDs de registro de propósito. Os valores são fictícios.
SET search_path = lizzo_app, pg_catalog;
INSERT INTO accounts (id, name, email, salt, hash, created, reset_digest, reset_expires)
VALUES ('titular','Titular','conta@example.test','','',0,'ficticio',4102444800000),
       ('fundador','Fundador','fundador@example.test','','',0,NULL,NULL),
       ('outro','Outra conta','outra@example.test','','',0,NULL,NULL);
INSERT INTO stage_admin VALUES (1,'fundador',1);
INSERT INTO companies (id,owner,config,revision,created) VALUES
  ('loja','titular','{"name":"Loja Exemplo","sector":"Comércio","enabled":["stock","sales","finance"],
    "custom":[{"key":"mod-pedidos","label":"Pedidos","fields":[]}],
    "units":[{"symbol":"kit","name":"Kit","fractional":false}]}',2,0),
  ('vizinha','outro','{"name":"Vizinha"}',0,0);
INSERT INTO subscriptions VALUES ('titular','loja',14000,'simulada',0),('outro','vizinha',14000,'simulada',0);
INSERT INTO access (id,company,"user",label,email,allowed,expires) VALUES
  ('suporte','loja','fundador','Suporte','fundador@example.test','["@lizzo-support"]',4102444800000),
  ('convite','loja',NULL,'Pessoa','pessoa@example.test','["stock"]',0);
INSERT INTO operations VALUES ('loja',2,'lote','titular',1,'import-catalog',NULL),
                              ('loja',1,'licenca','titular',0,'support-grant',NULL);
INSERT INTO leads VALUES ('pedido','Contato','contato@example.test','Oficina','Serviços','','','Nova',0);
INSERT INTO acceptance VALUES ('loja','caixa','ok','',0);
INSERT INTO images VALUES ('loja','foto','image/png',decode('00','hex'));
INSERT INTO wa_inbox VALUES ('msg','linha','contato',0,'Pessoa','','in');
INSERT INTO oauth_requests VALUES ('exemplo','navegador','login',NULL,4102444800000);
INSERT INTO sessions VALUES ('exemplo','titular','navegador',4102444800000);
INSERT INTO login_limits VALUES ('exemplo',2,4102444800000);

INSERT INTO entries (company,id,kind,data) VALUES
  ('loja','team','team-private','{"people":[{"id":"operador","active":true,"modules":["sales"],"rights":["sell"]}],"registers":[{"id":"main","name":"Balcão"}]}'),
  ('loja','evento','staff-log','{"id":"lote","operatorId":"operador","action":"import-catalog","target":"1 produto","at":0}'),
  ('loja','fatura','invoice','{"period":"2026-12","state":"simulada","amount":14000}'),
  ('loja','ordem','pix-order','{"txid":"teste"}'),
  ('loja','uso','payment-used','{"txid":"teste"}'),
  ('loja','m1','chat','{"staff":false,"created":1}'),
  ('loja','m2','chat','{"staff":true,"created":2,"closure":{"closedAt":3,"rating":5}}'),
  ('vizinha','m1','chat','{"staff":true,"created":2,"closure":{"closedAt":3,"rating":1}}');

-- Um fiado de R$ 10 com R$ 4 recebidos, uma venda estornada, duas vendas legadas
-- (com e sem título), uma despesa e um lançamento de outra loja para detectar vazamento.
INSERT INTO entries (company,id,kind,data)
SELECT empresa, chave, tipo,
       (jsonb_build_object('id',chave,'kind',tipo,'date','2026-12-15','created',1797332400000) || dados::jsonb)::text
FROM (VALUES
  ('loja','produto','stock','{"name":"Caneta","sku":"A","quantity":2,"min":3,"unit":"un","cost":100,"amount":500,"expiry":"2020-01-02"}'),
  ('loja','cor','stock','{"name":"Caneta azul","sku":"A","quantity":0,"unit":"un","parentId":"produto","variant":"azul"}'),
  ('loja','mov','moves','{"product":"produto","quantity":2,"direction":"Saída","amount":200}'),
  ('loja','cliente','clients','{"status":"Ativo"}'),
  ('loja','venda','sales','{"name":"Venda Um","amount":1000,"credit":true,"customer":"cliente","remaining":600,
    "status":"Pendente","due":"2026-12-20","lines":[{"product":"produto","price":500,"quantity":2}],
    "collections":[{"at":1797332400000,"amount":400,"method":"Dinheiro"}]}'),
  ('loja','pendente','finance','{"sale":"venda","amount":600,"status":"Pendente","direction":"Entrada"}'),
  ('loja','parcela','finance','{"sale":"venda","amount":400,"status":"Pago","direction":"Entrada"}'),
  ('loja','estorno','sales','{"amount":100,"status":"Cancelado","collections":[{"at":1797332400000,"amount":100},{"at":1797332401000,"amount":-100}]}'),
  ('loja','avulsa','sales','{"amount":250,"status":"Pago"}'),
  ('loja','antiga','sales','{"amount":350,"status":"Pago"}'),
  ('loja','titulo','finance','{"sale":"antiga","amount":350,"status":"Pago","direction":"Entrada"}'),
  ('loja','despesa','finance','{"amount":150,"status":"Pago","direction":"Saída"}'),
  ('loja','entrega','delivery','{"sale":"venda","status":"A separar"}'),
  ('loja','turno','till','{"category":"Abertura","shiftId":"turno","amount":500}'),
  ('loja','retirada','till','{"category":"Sangria","shiftId":"turno","amount":125,"direction":"Saída"}'),
  ('loja','conferencia','till','{"category":"Fechamento","shiftId":"antigo","amount":900,"expected":1000}'),
  ('vizinha','venda','sales','{"name":"Venda Um","amount":90000,"status":"Pago"}'),
  ('vizinha','pendente','finance','{"sale":"venda","amount":30000,"status":"Pendente","direction":"Entrada"}'),
  ('vizinha','outra','finance','{"sale":"avulsa","amount":9000,"status":"Pago","direction":"Entrada"}')
) AS base(empresa,chave,tipo,dados);
RESET search_path;
