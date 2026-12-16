create table orders(
    id int primary key,
    user_id int not null references users(id),
    amount decimal(10, 2) not null
)