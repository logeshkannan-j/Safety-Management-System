<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
     <%@taglib prefix="obj" uri="jakarta.tags.core" %>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Edit Safety Department Details</title>
 <style>
        body {
            margin: 0;
            padding: 0;
            background: linear-gradient(to right, #1f1c2c, #928dab);
            font-family: Arial, sans-serif;
            color: #fff;
        }
       .body {
           margin-top:355px;
           position: absolute;
            top: 55%;
            left: 50%;
            width: 900px;
            padding: 40px;
            transform: translate(-50%, -50%);
            background: rgba(0,0,0,.20);
            box-shadow: 0 15px 25px rgba(0,0,0,.20);
            border-radius: 10px;
        }

        h1 {
            text-align: center;
            color: #03e9f4;
            margin-bottom: 25px;
            
        }

        .form-group {
            margin-bottom: 20px;
        }

        .form-group label {
            display: block;
            font-size: 16px;
            color: #03e9f4;
            margin-bottom: 8px;
        }

        .form-group input {
            width: 100%;
            padding: 10px;
            border: none;
            border-radius: 8px;
            background: rgba(255, 255, 255, 0.1);
            color: #fff;
            font-size: 15px;
            border-bottom: 2px solid #03e9f4;
            outline: none;
            transition: 0.3s;
        }

        .form-group input:focus {
            border-color: #ff105f;
        }

        button {
            width: 100%;
            padding: 12px;
            border: none;
            background: #03e9f4;
            color: #000;
            border-radius: 8px;
            font-weight: bold;
            font-size: 16px;
            cursor: pointer;
            transition: 0.4s;
        }

        button:hover {
            background: #ff105f;
            color: #fff;
     
      }  
      </style>
</head>
<body>
<jsp:include page="adminmenu.jsp"></jsp:include>
 <jsp:include page="adminbanner.jsp"></jsp:include>
 
 
 <div class="body">
 <h1 class="text-white" style="text-align:center; margin-top:50px;">Edit Safety Department details</h1>  
                
                 <div>
                  <%
                 String sid=session.getAttribute("SID").toString();
                 
                 %>
                 <obj:forEach items="${officers}" var="data">
                    <form action="/admin/editsafetydepdb" method="post">
                        
                        <div class="mb-4 form-group">
                           <label >ID</label>
                           <input type="text" class="form-control" id="sid" name="sid" required value="<%=sid%>" readonly>
                        </div>
                    
                        <div class="mb-4 form-group">
                           <label >Name</label>
                           <input type="text" class="form-control" id="name" name="name" required value="${data.name}" readonly>
                        </div>
                        <div class="mb-4 form-group">
                           <label >Address</label>
                           <input type="text" class="form-control" id="address" name="address" required value="${data.address}">
                        </div>
                          <div class="mb-4 form-group">
                           <label >Mobile NO</label>
                           <input type="text" class="form-control" id="mobileno" name="mobileno" required value="${data.mobileno}">
                        </div>
                        
                        <div class="mb-4 form-group">
                           <label >Emergency Contact Person Name</label>
                           <input type="text" class="form-control" value="${data.emergencycontactpersonname} " id="emergencycontactpersonname" name="emergencycontactpersonname" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label > Emergency Contact Number</label>
                           <input type="text" class="form-control" value="${data.emergencycontactnum}" id="emergencycontactnum" name="emergencycontactnum" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label >Blood-Group</label>
                           <input type="text" class="form-control" value="${data.bloodgroup}" id="bloodgroup" name="bloodgroup" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Qualification</label>
                           <input type="text" class="form-control"  value="${data.qualification}"id="qualification" name="qualification" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Designation</label>
                           <input type="text" class="form-control" value="${data.designation}" id="designation" name="designation" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Experience</label>
                           <input type="text" class="form-control" value="${data.experience}" id="experience" name="experience" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label >Current-Salary</label>
                           <input type="text" class="form-control" value="${data.currentsalary}" id="currentsalary" name="currentsalary" required>
                        </div>
                        
                        <button type="submit" class="btn btn-primary w-100">Update</button>
                    </form>
                    </obj:forEach>
                </div>
                </div>
               
</body>
</html>