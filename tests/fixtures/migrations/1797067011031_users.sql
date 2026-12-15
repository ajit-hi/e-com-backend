create table users (
    id int primary key,
    name text,
    email text unique,
    password text
);