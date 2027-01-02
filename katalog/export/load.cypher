// Loads the store whose base address is https://gestaltadet.se/katalog: `nodes.csv` and `relationships.csv`, written beside this file by `interlingua export csv`.
// Copy the three files into Neo4j's import folder and run this script (cypher-shell -f load.cypher, or a Query window, statement by statement).
// It first deletes every node carrying this base address, with its connections: an edit made to those nodes in Neo4j is overwritten,
// what the store removed is dropped, and the data of every other system is left alone. Then it loads the two files in batches.
// The same two files load into a database of the store's own with `neo4j-admin database import full --nodes=nodes.csv --relationships=relationships.csv --multiline-fields=true <database>`.

MATCH (n {base: 'https://gestaltadet.se/katalog'}) CALL { WITH n DETACH DELETE n } IN TRANSACTIONS OF 1000 ROWS;
CREATE INDEX `address_of_concept` IF NOT EXISTS FOR (n:`Concept`) ON (n.address);
CREATE INDEX `address_of_description` IF NOT EXISTS FOR (n:`Description`) ON (n.address);
CREATE INDEX `address_of_element` IF NOT EXISTS FOR (n:`Element`) ON (n.address);
CREATE INDEX `address_of_relation` IF NOT EXISTS FOR (n:`Relation`) ON (n.address);
CREATE INDEX `address_of_retired` IF NOT EXISTS FOR (n:`Retired`) ON (n.address);
CREATE INDEX `address_of_view` IF NOT EXISTS FOR (n:`View`) ON (n.address);
CALL db.awaitIndexes();

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Concept'
CALL { WITH row CREATE (n:`Concept` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`definition` = CASE row.`definition` WHEN '' THEN null ELSE row.`definition` END,
        n.`key` = CASE row.`key` WHEN '' THEN null ELSE row.`key` END,
        n.`architecture_level` = CASE row.`architecture_level` WHEN '' THEN null ELSE row.`architecture_level` END,
        n.`decided_by` = CASE row.`decided_by` WHEN '' THEN null ELSE row.`decided_by` END,
        n.`term_sv` = CASE row.`term_sv` WHEN '' THEN null ELSE row.`term_sv` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Lösning'
CALL { WITH row CREATE (n:`Element`:`Lösning` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Verksamhetsfunktion'
CALL { WITH row CREATE (n:`Element`:`Verksamhetsfunktion` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Informationsobjekt'
CALL { WITH row CREATE (n:`Element`:`Informationsobjekt` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Representation'
CALL { WITH row CREATE (n:`Element`:`Representation` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Lagringsyta'
CALL { WITH row CREATE (n:`Element`:`Lagringsyta` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Element;Applikation'
CALL { WITH row CREATE (n:`Element`:`Applikation` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`level` = CASE row.`level` WHEN '' THEN null ELSE row.`level` END,
        n.`standing` = CASE row.`standing` WHEN '' THEN null ELSE row.`standing` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Relation'
CALL { WITH row CREATE (n:`Relation` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`description` = CASE row.`description` WHEN '' THEN null ELSE row.`description` END,
        n.`access` = CASE row.`access` WHEN '' THEN null ELSE row.`access` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Description'
CALL { WITH row CREATE (n:`Description` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`status` = CASE row.`status` WHEN '' THEN null ELSE row.`status` END,
        n.`owner` = CASE row.`owner` WHEN '' THEN null ELSE row.`owner` END,
        n.`date` = CASE row.`date` WHEN '' THEN null ELSE row.`date` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'View'
CALL { WITH row CREATE (n:`View` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END,
        n.`name` = CASE row.`name` WHEN '' THEN null ELSE row.`name` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
WITH row WHERE row.`:LABEL` = 'Retired'
CALL { WITH row CREATE (n:`Retired` {address: row.`:ID`, base: 'https://gestaltadet.se/katalog'})
    SET
        n.`id` = CASE row.`id` WHEN '' THEN null ELSE row.`id` END,
        n.`kind` = CASE row.`kind` WHEN '' THEN null ELSE row.`kind` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'AGGREGERAR'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`AGGREGERAR`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'AIMED_AT'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`AIMED_AT`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'ANVÄNDER'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`ANVÄNDER`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'ASSOCIERAS_MED'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`ASSOCIERAS_MED`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'COVERS'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`COVERS`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'FROM'
CALL { WITH row MATCH (a:`Relation` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`FROM`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'GENERIC'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`GENERIC`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'GER_FORM_ÅT'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`GER_FORM_ÅT`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'HAR_ÅTKOMST_TILL'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`HAR_ÅTKOMST_TILL`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END,
        r.`access` = CASE row.`access` WHEN '' THEN null ELSE row.`access` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'LISTS'
CALL { WITH row MATCH (a:`Description` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`LISTS`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'LISTS'
CALL { WITH row MATCH (a:`Description` {address: row.`:START_ID`}), (b:`View` {address: row.`:END_ID`})
    CREATE (a)-[r:`LISTS`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'MEETS'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`MEETS`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'NEEDS_RELATION'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`NEEDS_RELATION`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'OF_TYPE'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`OF_TYPE`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'OF_TYPE'
CALL { WITH row MATCH (a:`Relation` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`OF_TYPE`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'PARTITIVE'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`PARTITIVE`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'RELATED'
CALL { WITH row MATCH (a:`Concept` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`RELATED`]->(b)
    SET
        r.`label` = CASE row.`label` WHEN '' THEN null ELSE row.`label` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'REPLACED_BY'
CALL { WITH row MATCH (a:`Retired` {address: row.`:START_ID`}), (b:`Concept` {address: row.`:END_ID`})
    CREATE (a)-[r:`REPLACED_BY`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'SHOWS'
CALL { WITH row MATCH (a:`View` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`SHOWS`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'SKAPAR'
CALL { WITH row MATCH (a:`Element` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`SKAPAR`]->(b)
    SET
        r.`relation` = CASE row.`relation` WHEN '' THEN null ELSE row.`relation` END,
        r.`type_address` = CASE row.`type_address` WHEN '' THEN null ELSE row.`type_address` END
} IN TRANSACTIONS OF 1000 ROWS;

LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
WITH row WHERE row.`:TYPE` = 'TO'
CALL { WITH row MATCH (a:`Relation` {address: row.`:START_ID`}), (b:`Element` {address: row.`:END_ID`})
    CREATE (a)-[r:`TO`]->(b)
} IN TRANSACTIONS OF 1000 ROWS;
