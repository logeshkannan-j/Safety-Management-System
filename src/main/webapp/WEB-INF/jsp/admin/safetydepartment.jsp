<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
  <%@taglib prefix="obj" uri="jakarta.tags.core" %>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Safety Officer Details</title>
</head>
<body>
 <jsp:include page="adminmenu.jsp"></jsp:include>
 <jsp:include page="adminbanner.jsp"></jsp:include>
 <h1 class="text-white" style="text-align:center; margin-top:50px;">Safety department Details</h1>
 <div style="width: 100%; overflow-x: auto; white-space: nowrap;">
 <table class="table table-bordered">
 <thead>
 <tr>
   <td>ID</td>
 <td> Name</td>
 <td> Date Of birth</td>
  <td>Gender</td>
  <td>Address</td>
  <td>Mobile</td>
  <td>Emergency Contact Person Name</td>
  <td>Emergency Contact Number</td>
  <td>Blood Group</td>
  <td>Qualification</td>
  <td>Designation</td>
  <td>Experience </td>
  <td>Current Salary</td>
  <td colspan="2">Action</td>
  </tr>
  </thead>
  <tbody>
   <obj:forEach items="${officers}" var="data">
   <tr>
   <td>${data.sid}</td>
 <td>${data.name}</td>
 <td> ${data.dateofbirth}</td>
  <td>${data.gender}</td>
  <td>${data.address}</td>
  <td>${data.mobileno}</td>
  <td>${data.emergencycontactpersonname}</td>
  <td>${data.emergencycontactnum}</td>
  <td>${data.bloodgroup}</td>
  <td>${data.qualification}</td>
  <td>${data.designation}</td>
  <td>${data.experience }</td>
  <td>${data.currentsalary }</td>
  <td>
  <form method="post" action="/admin/editsafetydep">
  
  <input type ="hidden" value="${data.sid}" name="sid">
  <button>Edit</button>
  </form>
  </td>
  <td>
  <form method="post" action="/admin/deletesafetydepdb">
  
  <input type ="hidden" value="${data.sid}" name="sid">
  <button>Delete</button>
  </form>
  </td>
  </tr>
   </obj:forEach>
   </tbody>
 </table>
</div>

</body>
</html>