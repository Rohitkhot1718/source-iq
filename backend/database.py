from pymongo import MongoClient

client = MongoClient("mongodb://roy:1718@mongo:27017/rag?authSource=admin")
db = client["rag"]

def get_db():
    return db
