import random
import string

def generate_hash(length=5):
    characters = string.ascii_lowercase + string.digits
    return ''.join(random.choice(characters) for _ in range(length))

def create_query():
    values = []
    # 0부터 100까지 (총 101개 테이블)
    for i in range(101):
        hash_id = generate_hash()
        values.append(f"({i}, '{hash_id}')")
    
    query = "INSERT INTO tables (table_no, hash_id)\nVALUES "
    query += ",\n       ".join(values)
    query += "\nON CONFLICT (table_no) DO NOTHING;"
    
    with open("query.txt", "w", encoding="utf-8") as f:
        f.write(query)
    
    print("Successfully generated query.txt for 101 tables.")

if __name__ == "__main__":
    create_query()
