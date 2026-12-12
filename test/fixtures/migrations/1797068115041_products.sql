create table products(
    id int generated always as identity primary key,
    name text,
    description text,
    image text,
    price decimal(10, 2)
)